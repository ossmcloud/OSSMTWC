/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['N/file', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', '../../data/oTWC_company.js', '../../data/oTWC_companyUI.js', '../../data/oTWC_profile.js', '../../data/oTWC_file.js', '../../O/oTWC_nsFileUtils.js', '../../data/oTWC_utils.js'],
    (file, core, coreSQL, recu, twcCompany, twcCompanyUI, twcProfile, twcFile, nsFileUtils, twcUtils) => {

        function saveFile(recordId, fileObject, folder) {
            nsFileUtils.checkUploadSize(fileObject);
            var nsFile = nsFileUtils.writeFile({
                name: `${recordId}_${fileObject.name}`,
                fileType: nsFileUtils.getFileType(fileObject.type),
                content: fileObject.content,
                folder: folder,
                size: parseInt(fileObject.size) || null,
            });
            return nsFile.fileId;
        }

        function archiveProfileCurrentFile(certCode, profileRecord, fileName, userInfo) {
            var currentFile = profileRecord.get(`custrecord_twc_prof_${certCode}_filename`);
            if (currentFile) {
                try {

                    var fileType = twcUtils.getFileTypes().find(f => { return f.isCert; });

                    var currentFileName = profileRecord.getText(`custrecord_twc_prof_${certCode}_filename`);
                    const fileObj = file.load({ id: currentFile });
                    fileObj.name = `${(new Date()).format()}_${currentFileName}`;
                    fileObj.save();

                    var f = twcFile.get();
                    f.name = fileName;
                    f.recordType = twcProfile.Type;
                    f.recordID = profileRecord.id;
                    f.description = 'kept for historical purposes';
                    f.file = currentFile;
                    if (fileObj.fileType != 'JSON') { f.fileSize = fileObj.size; }     // @@NOTE: bytes, not for a large file (chunk 0 is only a piece of it)
                    f.metaData = certCode;
                    f.r_type = fileType?.value;
                    f.status = (fileType) ? twcUtils.FileStatus.Superseded : null;
                    f.uploadedBy = userInfo?.profile;
                    f.save();
                } catch (error) {
                    core.logDebug('PROFILE-ARCHIVE-CERT', `cert: ${certCode} - profile id: ${profileRecord.id} - file id: ${currentFile} - error: ${error.message}`);
                }
            }
        }

        function saveCompanyChildRecord(company, childRecord, options, userInfo) {
            var response = {};

            // @@NOTE: client request (NEXUS permissions): NO ONE (employees included) can delete a profile or a file from NEXUS
            //         (the delete icon is not shown, data/oTWC_companyUI.js), H&S / Method Statement files can be set to Superseded instead (supersedeCompanyFile)
            if (childRecord.delete) {
                throw new Error('Profiles and files cannot be deleted from NEXUS');
            }

            if (childRecord.type == twcFile.Type) {
                childRecord.recordType = twcCompany.Type;
                childRecord.recordID = company.id;
                // @@NOTE: if a file is uploaded we set the status to pending, even if file not new
                if (options.document.fileObject) {
                    childRecord.status = twcUtils.FileStatus.Pending;
                    if (childRecord.id) {
                        // @@NOTE: if we already have a file we increase the revision
                        if (!childRecord.revision) { childRecord.revision = 1; }
                        childRecord.revision += 1;
                    }
                }
                // @@NOTE: we could have a modified by and ony set this when record created but that may be too far, after all we can see the system notes
                childRecord.uploadedBy = userInfo.profile;

                response.id = childRecord.save()
                response.record = {
                    [twcFile.Fields.STATUS]: childRecord.status,
                    [twcFile.Fields.STATUS + '_name']: twcUtils.getFileStatusName(childRecord.status),
                    [twcFile.Fields.REVISION]: childRecord.revision,
                }

                if (options.document.fileObject) {
                    var folder = nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/Companies/C${company.id.pad(7)}`);
                    var fileId = saveFile(company.id, options.document.fileObject, folder);
                    // @@NOTE: bytes, taken in the browser when the file is picked (readFile: File.size), accurate for large files too (custrecord_twc_file_size)
                    recu.submit(twcFile.Type, response.id, [twcFile.Fields.FILE, twcFile.Fields.FILE_SIZE], [fileId, parseInt(options.document.fileObject.size) || null]);
                    response.fileId = fileId;
                }

            } else if (childRecord.type == twcProfile.Type) {

                childRecord.company = company.id;
                response.id = childRecord.save();
                response.record = {};

                if (options.profile.certs) {
                    for (var c in options.profile.certs) {
                        var fileObject = options.profile.certs[c];

                        archiveProfileCurrentFile(c, childRecord, fileObject.name, userInfo);

                        var folder = nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/Companies/C${company.id.pad(7)}/P${response.id.pad(7)}`);
                        var fileId = saveFile(response.id, fileObject, folder);
                        recu.submit(twcProfile.Type, response.id, `custrecord_twc_prof_${c}_filename`, fileId);
                    }
                }



            } else {
                throw new Error(`Invalid Child Record Type: ${childRecord.type}`)
            }

            return response
        }

        // @@NOTE: client request (NEXUS permissions): a NEXUS user can set one of their company H&S / Method Statement files to Superseded (instead of deleting it)
        //         'supersede' row action on the Contractor Files table (data/oTWC_companyUI.js), the table hides Superseded files
        //         the file must be an active company file of the given company (non employees: their own company) with an H&S or Method Statement file type
        function supersedeCompanyFile(options, userInfo) {
            var companyId = parseInt(options.company?.id) || 0;
            var fileId = parseInt(options.file) || 0;
            if (!companyId || !fileId) { throw new Error('invalid parameters passed'); }
            if (!userInfo.isEmployee && companyId != userInfo.companyProfile?.id) { throw new Error('You can only change the files of your own company'); }

            var companyFile = coreSQL.first(`
                select  f.id, f.${twcFile.Fields.STATUS} as status
                from    ${twcFile.Type} f
                join    customrecord_twc_file_type t on t.id = f.${twcFile.Fields.R_TYPE}
                where   f.id = ${fileId}
                and     f.isinactive = 'F'
                and     f.${twcFile.Fields.RECORD_TYPE} = '${twcCompany.Type}'
                and     f.${twcFile.Fields.RECORD_ID} = ${companyId}
                and     (t.custrecord_twc_file_type_hs = 'T' or t.custrecord_twc_file_type_method = 'T')
            `);
            if (!companyFile) { throw new Error('Only the H&S / Method Statement files of the company can be set to Superseded'); }
            if (companyFile.status == twcUtils.FileStatus.Superseded) { return { status: 'success' }; }

            recu.submit(twcFile.Type, fileId, twcFile.Fields.STATUS, twcUtils.FileStatus.Superseded);
            return { status: 'success' };
        }

        function getCompanyChildRecord(options, userInfo) {
            var childRecord = null;
            if (options.profile) {

                childRecord = twcProfile.get(options.profile.id);
                childRecord.copyFromObject(options.profile);
                childRecord.delete = options.profile.delete;

            } else if (options.document) {
                childRecord = twcFile.get(options.document.id);
                childRecord.copyFromObject(options.document);
                childRecord.delete = options.document.delete;
            } else {
                throw new Error(`No Child Record Found in payload`)
            }
            return childRecord;
        }


        return {
            getCompanyInfoPanels: twcCompanyUI.getCompanyInfoPanels,
            getCompanyProfilesPanel: twcCompanyUI.getCompanyProfilesPanel,


            getProfileInfo(pageData) {
                var company = null;
                if (pageData.userInfo.isEmployee) {
                    company= twcCompany.select({ noAlias: true, where: { id: pageData.recId || pageData.userInfo.companyProfile?.id || 0 } })[0];
                } else {
                    if (!pageData.userInfo.companyProfile) { throw new Error('There is no company profile associated to your profile, contact TL Administrator to get this resolved') }
                    company =  twcCompany.select({ noAlias: true, where: { id: pageData.userInfo.companyProfile?.id || 0 } })[0];
                }
                if (!company) { throw new Error(`No company profile loaded`); }
                return company;
            },

            // @@NOTE: the company is only used for its id (the company record is never saved here): the page's company fields are NOT copied onto it anymore,
            //         copyFromObject set every company field on the loaded record and threw on a select value NetSuite rejects (Issue 327, client RED FM:
            //         'custrecord_twc_co_pl_inc_file [4885]: You have entered an Invalid Field Value' when uploading an insurance / H&S / Method Statement file)
            saveCompanyChildRecord: (options, userInfo) => {
                var company = twcCompany.get(options.company.id);
                var childRecord = getCompanyChildRecord(options, userInfo);
                return saveCompanyChildRecord(company, childRecord, options, userInfo)
            },
            getCompanyChildRecord: (options, userInfo) => {
                // @@NOTE: same as saveCompanyChildRecord: the page's company fields are not copied onto the record (only its id is used)
                var company = twcCompany.get(options.company.id);
                var childRecord = getCompanyChildRecord(options, userInfo);
                return twcCompanyUI.getCompanyChildRecord(company, childRecord, userInfo, options.isInsurance);
            },

            supersedeCompanyFile: supersedeCompanyFile,

            // @@IMPORTANT: client request (NEXUS permissions): Company Address is the ONLY company field that can be changed from NEXUS (by anyone, employees included)
            //              any other field in the payload is ignored (the page shows them read-only, data/oTWC_companyUI.js)
            //              non employees can only save their own company
            saveCompanyProfile(payload, userInfo) {
                var companyId = parseInt(payload?.id) || 0;
                if (!companyId) { throw new Error('invalid parameters passed'); }
                if (!userInfo?.isEmployee && companyId != userInfo?.companyProfile?.id) { throw new Error('You can only change your own company'); }
                if (payload[twcCompany.Fields.COMPANY_ADDRESS] === undefined) { throw new Error('Only the Company Address can be changed'); }

                recu.submit(twcCompany.Type, companyId, [twcCompany.Fields.COMPANY_ADDRESS], [payload[twcCompany.Fields.COMPANY_ADDRESS]]);
            }
        }
    });
