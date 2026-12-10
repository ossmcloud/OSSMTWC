/**
 *@NApiVersion 2.1
 *@NScriptType Suitelet
 *@NModuleScope public
 *@NAmdConfig  /SuiteBundles/Bundle 548734/O/config.json
 */
define(['N/file', 'O/suitlet', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', './O/oTWC_nsFileUtils.js', './data/oTWC_utils.js', './data/oTWC_file.js', './data/oTWC_fileType.js', './data/oTWC_company.js', './data/oTWC_profile.js', './data/oTWC_site.js', './data/oTWC_srf.js', './data/oTWC_sds.js', './data/oTWC_saf.js', './data/oTWC_troubleTickets.js'],
    function (file, uis, core, coreSQL, recu, nsFileUtils, twcUtils, twcFile, twcFileType, twcCompany, twcProfile, twcSite, twcSrf, twcSds, twcSaf, twcTrblTkts) {
        var suiteLet = uis.new({ title: 'Radix File Import Utility' });
        suiteLet.get = (context, s) => {

            twcThemesUE.setForm(s.form);
            s.form.fieldHtml('nothing to do here')

        }

        suiteLet.post = (context, s) => {
            if (context.request.parameters.action == 'upload-file') {
                var payload = JSON.parse(context.request.body);

                if (!payload.fileName) { throw new Error('No file name provided'); }

                // @@NOTE: get record type, based on it get record id using radix reference
                var record = getRecordInfo(payload.recordType, payload.radixId, payload);

                // @@NOTE: get folder
                var folder = getFolder(payload.recordType, record, payload);

                // @@NOTE: profile certification file (Profile_files_v2.csv): certCode = twcUtils.Certs[x].code (climber, rescue, rf, rooftop)
                var cert = getProfileCert(payload);

                var nsFileName = `${record.id}_${payload.fileName}`;
                if (cert) {
                    // @@NOTE: the same file name can be used for more certs of the same profile (e.g. "Climbing & Rescue" pdf for climber and rescue)
                    //         so cert files are unique by Radix file id (as SRF files): it goes in the File Cabinet file name and the duplicate check is done on it
                    if (!payload.radixFileId) { throw new Error('No Radix file id provided (required for profile certification files)'); }
                    nsFileName = `${record.id}_${payload.radixFileId}_${payload.fileName}`;
                    var checkNs = coreSQL.first({ query: `select id from file where folder = ? and name = ?`, params: [folder, nsFileName] });
                    if (checkNs) { throw new Error(`Radix file ${payload.radixFileId} already imported for this profile (file cabinet id ${checkNs.id})`); }
                    // @@NOTE: files imported by the first profile import (Profile_files.csv) keep the Radix file id in the meta data (JSON)
                    var checkOld = coreSQL.first({
                        query: `
                            select  id
                            from    ${twcFile.Type}
                            where   ${twcFile.Fields.RECORD_TYPE} = '${twcProfile.Type}'
                            and     ${twcFile.Fields.RECORD_ID} = '${record.id}'
                            and     ${twcFile.Fields.META_DATA} like ?
                        `,
                        params: [`%"radixFileId":"${String(payload.radixFileId).trim()}"%`]
                    });
                    if (checkOld) { throw new Error(`Radix file ${payload.radixFileId} already imported for this profile (twc file id ${checkOld.id})`); }

                } else if (twcSrf.Type == payload.recordType || twcTrblTkts.Type == payload.recordType) {
                    // @@NOTE: an SRF can have different Radix files with the same name (e.g. same drawing uploaded by the customer and as Towercom response)
                    //         so SRF files are unique by Radix file id: it goes in the File Cabinet file name and the duplicate check is done on it
                    //         same for trouble tickets (photos often have the same name, e.g. image.jpg)
                    var recLabel = twcSrf.Type == payload.recordType ? 'SRF' : 'trouble ticket';
                    if (!payload.radixFileId) { throw new Error(`No Radix file id provided (required for ${recLabel} files)`); }
                    nsFileName = `${record.id}_${payload.radixFileId}_${payload.fileName}`;
                    var checkNs = coreSQL.first({ query: `select id from file where folder = ? and name = ?`, params: [folder, nsFileName] });
                    if (checkNs) { throw new Error(`Radix file ${payload.radixFileId} already imported for this ${recLabel} (file cabinet id ${checkNs.id})`); }

                } else {
                    var check = coreSQL.first({
                        query: `
                            select  id
                            from    ${twcFile.Type}
                            where   ${twcFile.Fields.RECORD_TYPE} = '${payload.recordType}'
                            and     ${twcFile.Fields.RECORD_ID} = '${record.id}'
                            and     ${twcFile.Fields.NAME} = ?
                        `,
                        params: [payload.fileName]
                    });
                    if (check) { throw new Error(`A file with same name for same record already found`); }
                }


                var fileId = file.create({
                    name: nsFileName,
                    fileType: nsFileUtils.getFileTypeFromExt(payload.fileName),
                    contents: payload.content,
                    encoding: file.Encoding.UTF8,
                    folder: folder,
                }).save();


                // @@NOTE: now create file record
                var twcType = getFileType(payload)

                var fileTypeInfo = null;
                if (cert) {
                    // @@NOTE: Radix certification files: the latest of each profile / cert (linkToProfile) is approved, the older ones are superseded
                    fileTypeInfo = { id: payload.linkToProfile == 'T' ? twcUtils.FileStatus.Approved : twcUtils.FileStatus.Superseded };
                } else if (twcSds.Type == payload.recordType) {
                    // @@NOTE: SDS pdf: file status follows the SDS status (same rule as modules/oTWC_sdsRender.js)
                    fileTypeInfo = { id: getSdsFileStatus(record.sds_status) };
                } else if (twcSrf.Type == payload.recordType) {
                    // @@NOTE: same type / status the portal uses for SRF attachments (ui/modules/oTWC_siteRequestUtils.js)
                    fileTypeInfo = { id: twcUtils.SrfDeafultFileType.status };
                } else {
                    fileTypeInfo = coreSQL.first(`
                        select  top 1 fs.id, fs.name
                        from    customrecord_twc_file_type ft
                        join    customrecord_twc_file_status fs on BUILTIN.MNFILTER(custrecord_twc_file_type_statuses , 'MN_INCLUDE', '', 'TRUE', fs.id) = 'T'
                        where   ft.id = ${twcType?.twcType || 0}
                        order by fs.id desc
                    `);
                }

                var f = twcFile.get();
                f.name = payload.fileName;
                f.description = payload.description;
                f.recordType = payload.recordType;
                f.recordID = record.id;
                f.revision = '1';
                f.file = fileId;
                // @@NOTE: profile cert: type = the file type flagged as certification (as the portal, ui/modules/oTWC_companyProfileUtils.js)
                // @@IMPORTANT: the type must be set BEFORE the status: changing the type clears the status
                f.r_type = cert ? (twcUtils.getFileTypes({ filters: { 't.custrecord_twc_file_type_cert': 'T' } })[0]?.value || twcType?.twcType) : twcType?.twcType;
                f.status = fileTypeInfo?.id;
                f.imported = true;
                f.metaData = JSON.stringify({
                    radixType: twcType,
                    radixFileId: payload.radixFileId,
                    submitted: payload.submitted,
                    radixSdsId: payload.radixSdsId,
                });
                if (cert) {
                    // @@NOTE: same as the portal (archiveProfileCurrentFile / getCertFileHistory): meta data = cert code (the cert history filters on it)
                    f.metaData = cert.code;
                }
                f.save();

                if (cert && payload.linkToProfile != 'T') {
                    // @@NOTE: older cert file: superseded (set again after save, the status was not kept when set on the record)
                    recu.submit(twcFile.Type, f.id, twcFile.Fields.STATUS, twcUtils.FileStatus.Superseded);
                    return { status: 'success', message: `twc file id: ${f.id} - superseded` }
                }

                if (twcSds.Type == payload.recordType) {
                    // @@IMPORTANT: Radix migrated SRFs never render the SDS, print / sign / execute read the pdf linked here
                    //              (see ui/oTWC_print_srf_sds_sl.js and checkRadixSdsPdf in ui/oTWC_spaceRequest_sl.js)
                    recu.submit(twcSds.Type, record.id, twcSds.Fields.PDF, f.id);
                }

                if (cert) {
                    // @@NOTE: latest cert file: the profile cert field holds the File Cabinet file id (as the portal sets it)
                    //         a file already on the profile (e.g. uploaded from the portal) is never overwritten: the imported one is then superseded
                    var profileFile = coreSQL.first(`select ${cert.fieldFile} as file_id from ${twcProfile.Type} where id = ${parseInt(record.id) || 0}`);
                    if (profileFile?.file_id) {
                        recu.submit(twcFile.Type, f.id, twcFile.Fields.STATUS, twcUtils.FileStatus.Superseded);
                        return { status: 'success', message: `twc file id: ${f.id} - superseded - NOT linked to profile: ${cert.fieldFile} already set (file cabinet id ${profileFile.file_id})` }
                    }
                    // @@NOTE: status set again after save (the status was not kept when set on the record)
                    recu.submit(twcFile.Type, f.id, twcFile.Fields.STATUS, twcUtils.FileStatus.Approved);
                    recu.submit(twcProfile.Type, record.id, cert.fieldFile, fileId);
                    return { status: 'success', message: `twc file id: ${f.id} - approved - linked to profile ${cert.fieldFile}` }
                }

                return { status: 'success', message: `twc file id: ${f.id}` }

            } else if (context.request.parameters.action == 'link-saf-file') {
                // @@NOTE: Radix SAF files are the contractor company H&S Plans / Method Statements, already imported on the company (Company_files.csv)
                //         so nothing is uploaded: the company twc file is found by its Radix file id and linked to the SAF H&S / Method Statement fields
                //         (same fields the portal sets, ui/modules/oTWC_siteAccessUtils.js)
                var payload = JSON.parse(context.request.body);
                if (!payload.radixFileId) { throw new Error('No Radix file id provided'); }

                var saf = coreSQL.first({ query: `select id, name from ${twcSaf.Type} where ${twcSaf.Fields.RADIX_ID} = ?`, params: [String(payload.radixId).trim()] });
                if (!saf) { throw new Error(`No SAF found for Radix SAF id: ${payload.radixId}`) }

                var company = getRecordInfo(twcCompany.Type, payload.radixCompanyId);

                // @@NOTE: imported twc files keep the Radix file id in the meta data (JSON): {"radixType":...,"radixFileId":"5046",...}
                var twcFileInfo = coreSQL.first({
                    query: `
                        select  f.id, f.name, ft.custrecord_twc_file_type_hs as health_safety, ft.custrecord_twc_file_type_method as method_stat
                        from    ${twcFile.Type} f
                        left join customrecord_twc_file_type ft on ft.id = f.${twcFile.Fields.R_TYPE}
                        where   f.${twcFile.Fields.RECORD_TYPE} = '${twcCompany.Type}'
                        and     f.${twcFile.Fields.RECORD_ID} = ${parseInt(company.id) || 0}
                        and     f.${twcFile.Fields.META_DATA} like ?
                    `,
                    params: [`%"radixFileId":"${String(payload.radixFileId).trim()}"%`]
                });
                if (!twcFileInfo) { throw new Error(`Company file not found (Radix file id ${payload.radixFileId}, company Radix id ${payload.radixCompanyId}): import the company files first`) }

                // @@NOTE: H&S or Method Statement: from the twc file type flags (as the portal does), the Radix file type is used if the type has neither flag
                var isHs = twcFileInfo.health_safety == 'T';
                var isMs = twcFileInfo.method_stat == 'T';
                if (!isHs && !isMs) {
                    isHs = payload.fileType == 'H&S Plan';
                    isMs = payload.fileType == 'Method Statement';
                }
                if (!isHs && !isMs) { throw new Error(`Company file ${twcFileInfo.name} (twc file id ${twcFileInfo.id}) is neither an H&S Plan nor a Method Statement`) }

                var safRec = twcSaf.get(saf.id);
                var hs = toIdList(safRec.health_and_Safety);
                var ms = toIdList(safRec.methodStatement);
                var fileId = String(twcFileInfo.id);
                if ((!isHs || hs.includes(fileId)) && (!isMs || ms.includes(fileId))) {
                    throw new Error(`Company file ${twcFileInfo.name} (twc file id ${fileId}) already linked to SAF ${saf.name}`);
                }
                if (isHs && !hs.includes(fileId)) { hs.push(fileId); }
                if (isMs && !ms.includes(fileId)) { ms.push(fileId); }
                safRec.health_and_Safety = hs;
                safRec.methodStatement = ms;
                safRec.save();

                return { status: 'success', message: `SAF ${saf.name}: linked twc file id ${fileId} as ${isHs ? 'H&S' : ''}${isHs && isMs ? ' / ' : ''}${isMs ? 'Method Statement' : ''}` }

            } else {
                throw new Error('Invalid or unrecognised action :(');
            }
        }


        const RADIX_FILE_TYPES = [
            { radixType: 1, radixName: 'H&S Plan', twcType: twcUtils.SB ? 1 : 5 },
            { radixType: 2, radixName: 'Method Statement', twcType: twcUtils.SB ? 2 : 6 },
            { radixType: 3, radixName: 'Towercom T&C - Profile', twcType: twcUtils.SB ? null : null },
            { radixType: 4, radixName: 'Towercom T&C - Company', twcType: twcUtils.SB ? null : null },
            { radixType: 5, radixName: 'Climber Certification', twcType: twcUtils.SB ? 9 : 10 },
            { radixType: 6, radixName: 'Rescue Climber Certification', twcType: twcUtils.SB ? 9 : 10 },
            { radixType: 7, radixName: 'RF Certification', twcType: twcUtils.SB ? 9 : 10 },
            { radixType: 8, radixName: 'Rooftop Certification', twcType: twcUtils.SB ? 9 : 10 },
            { radixType: 9, radixName: 'Climber Certification', twcType: twcUtils.SB ? 9 : 10 },
            { radixType: 10, radixName: 'Rescue Certification', twcType: twcUtils.SB ? 9 : 10 },
            { radixType: 11, radixName: 'RF Certification', twcType: twcUtils.SB ? 9 : 10 },
            { radixType: 12, radixName: 'Rooftop Certification', twcType: twcUtils.SB ? 9 : 10 },
            { radixType: 13, radixName: 'Employer Liability', twcType: twcUtils.SB ? 6 : 7 },
            { radixType: 14, radixName: 'Public Liability', twcType: twcUtils.SB ? 6 : 7 },
            { radixType: 15, radixName: 'Tower Mounted Equipment', twcType: twcUtils.SB ? null : null },
            { radixType: 16, radixName: 'Additional Tower Mounted Equipment', twcType: twcUtils.SB ? null : null },
            { radixType: 17, radixName: 'Ground & Indoor Equipment', twcType: twcUtils.SB ? null : null },
            { radixType: 18, radixName: 'Space Request', twcType: twcUtils.SB ? 12 : 109 },
            { radixType: 19, radixName: 'Final Drawings', twcType: twcUtils.SB ? 11 : 11 },
            { radixType: 20, radixName: 'Trouble Ticket', twcType: twcUtils.SB ? 7 : 112 },
            { radixType: 21, radixName: 'Space Request Response', twcType: twcUtils.SB ? 12 : 109 },
            { radixType: 22, radixName: 'TL Drawing', twcType: twcUtils.SB ? 11 : 11 },
            { radixType: 23, radixName: 'Space Request Response Old', twcType: twcUtils.SB ? 12 : 109 },
            { radixType: 24, radixName: 'Trouble Ticket Resolution', twcType: twcUtils.SB ? 5 : 8 },
        ]

        // @@HARDCODED: @@GO-LIVE:
        const TWC_SITE_FILE_TYPES = [
            { name: 'Access Drawings', twcType: twcUtils.SB ? 15 : 103, radixFolder: 'Access' },
            { name: 'Agreements', twcType: twcUtils.SB ? 20 : 104, radixFolder: 'Agreements' },
            { name: 'CAD Drawings', twcType: twcUtils.SB ? 21 : 105, radixFolder: 'CAD Drawings' },
            { name: 'Elevations', twcType: twcUtils.SB ? 22 : 106, radixFolder: 'Elevations' },
            { name: 'License Map', twcType: twcUtils.SB ? 14 : 102, radixFolder: 'Licence Maps' },
            { name: 'Panoramics', twcType: twcUtils.SB ? 23 : 107, radixFolder: 'Panoramics' },
            { name: 'Site Safety', twcType: twcUtils.SB ? 24 : 108, radixFolder: 'Site Safety' },

        ]

        function getFileType(payload) {
            if (twcSite.Type == payload.recordType) {
                return TWC_SITE_FILE_TYPES.find(t => { return t.radixFolder == payload.folder; })
            } else if (twcSds.Type == payload.recordType) {
                // @@NOTE: same rule as twcSdsEngine.getSDSFileType(): first active file type flagged as SDS (no hard-coded id)
                var sdsType = twcUtils.getFileTypes({ filters: { [`t.${twcFileType.Fields.SDS}`]: 'T' } })[0];
                if (!sdsType) { throw new Error('No SDS file type found (file type with SDS flag)'); }
                return { name: sdsType.text, twcType: sdsType.value };
            } else if (twcSrf.Type == payload.recordType) {
                // @@NOTE: all SRF files are "SRF Attachment" (SB/LIVE id switched in twcUtils), the Radix type is kept in the meta data
                var radixType = RADIX_FILE_TYPES.find(t => { return t.radixType == payload.fileType; });
                return { radixType: radixType?.radixType || payload.fileType, radixName: radixType?.radixName, twcType: twcUtils.SrfDeafultFileType.id };
            } else {
                return RADIX_FILE_TYPES.find(t => { return t.radixType == payload.fileType; })
            }
        }

        function getProfileCert(payload) {
            if (twcProfile.Type != payload.recordType || !payload.certCode) { return null; }
            var certCode = String(payload.certCode).trim().toLowerCase();
            for (var k in twcUtils.Certs) {
                if (twcUtils.Certs[k].code == certCode) { return twcUtils.Certs[k]; }
            }
            throw new Error(`Invalid profile certification code: ${payload.certCode}`);
        }

        function getSdsFileStatus(sdsStatus) {
            if (sdsStatus == twcUtils.SdsStatus.Current) { return twcUtils.FileStatus.Approved; }
            if (sdsStatus == twcUtils.SdsStatus.Superseded) { return twcUtils.FileStatus.Superseded; }
            return twcUtils.FileStatus.Pending;
        }

        function toIdList(value) {
            if (!value) { return []; }
            var list = Array.isArray(value) ? value : String(value).split(/[,\u0005]/);
            return list.map(v => { return String(v).trim(); }).filter(v => { return v; });
        }

        function getSrfByRadixId(radixId) {
            var srf = coreSQL.first({
                query: `
                    select  srf.id, srf.name, site.${twcSite.Fields.SITE_ID} as site_id
                    from    ${twcSrf.Type} srf
                    left join ${twcSite.Type} site on site.id = srf.${twcSrf.Fields.SITE}
                    where   srf.${twcSrf.Fields.RADIX_ID} = ?
                `,
                params: [String(radixId).trim()]
            });
            if (!srf) { throw new Error(`No SRF found for Radix SRF id: ${radixId}`) }
            if (!srf.site_id) { throw new Error(`SRF ${srf.name} [Radix: ${radixId}] found but no site assigned to it`) }
            return srf;
        }

        function getRecordInfo(type, radixId, payload) {
            if (twcCompany.Type == type) {
                var rec = coreSQL.first(`select id from ${type} where ${twcCompany.Fields.RADIX_COMPANY_TABLE_ENTRY_NUMBER} = '${radixId}'`);
                if (!rec) { throw new Error(`No company found for Radix id: ${radixId}`) }
                return rec;

            } else if (twcProfile.Type == type) {
                var rec = coreSQL.first(`select id, custrecord_twc_prof_company as company from ${type} where ${twcProfile.Fields.RADIX_PROFILE_TABLE_ENTRY_NUMBER} = '${radixId}'`);
                if (!rec) { throw new Error(`No profile found for Radix id: ${radixId}`) }
                if (!rec.company) { throw new Error(`Profile [Radix: ${radixId} / NS: ${rec.id}] found but no company assigned to it`) }
                return rec;

            } else if (twcSite.Type == type) {
                // @@NOTE: this is Radix file name => Site Name - SITECODE
                var siteCode = radixId.indexOf('-') > 0 ? radixId.split('-')[1].trim() : radixId.trim();
                var rec = coreSQL.first(`select id, ${twcSite.Fields.SITE_ID} as site_id from ${type} where ${twcSite.Fields.SITE_ID} = '${siteCode}'`);
                if (!rec) { throw new Error(`No site found for Radix id: ${radixId}`) }
                return rec;

            } else if (twcSds.Type == type) {
                // @@NOTE: the SDS radix id is not always set (SDS headers built by oTWC_srfWorkflowRadix.js do not set it)
                //         so we find the SDS via its SRF (radixId = Radix SRF id), the Radix SDS id is only used as a cross-check
                var srf = getSrfByRadixId(radixId);

                var rec = coreSQL.first(`
                    select  id, ${twcSds.Fields.STATUS} as sds_status, ${twcSds.Fields.PDF} as pdf, ${twcSds.Fields.RADIX_ID} as sds_radix_id
                    from    ${twcSds.Type}
                    where   ${twcSds.Fields.SRF} = ${parseInt(srf.id) || 0}
                `);
                if (!rec) { throw new Error(`No SDS found for SRF ${srf.name} [Radix: ${radixId}]`) }
                if (rec.pdf) { throw new Error(`SDS PDF already set for SRF ${srf.name} (twc file id ${rec.pdf})`) }
                if (payload?.radixSdsId && rec.sds_radix_id && String(rec.sds_radix_id).trim() != String(payload.radixSdsId).trim()) {
                    throw new Error(`Radix SDS id mismatch for SRF ${srf.name}: NetSuite SDS has ${rec.sds_radix_id}, file is for ${payload.radixSdsId}`);
                }

                rec.srf_id = srf.id;
                rec.srf_name = srf.name;
                rec.site_id = srf.site_id;
                return rec;

            } else if (twcSrf.Type == type) {
                return getSrfByRadixId(radixId);

            } else if (twcTrblTkts.Type == type) {
                var rec = coreSQL.first({
                    query: `
                        select  tk.id, tk.name, site.${twcSite.Fields.SITE_ID} as site_id
                        from    ${twcTrblTkts.Type} tk
                        left join ${twcSite.Type} site on site.id = tk.${twcTrblTkts.Fields.SITE}
                        where   tk.${twcTrblTkts.Fields.RADIX_ID} = ?
                    `,
                    params: [String(radixId).trim()]
                });
                if (!rec) { throw new Error(`No trouble ticket found for Radix id: ${radixId}`) }
                if (!rec.site_id) { throw new Error(`Trouble ticket ${rec.name} [Radix: ${radixId}] found but no site assigned to it`) }
                return rec;

            } else {
                throw new Error(`Invalid type: ${type}`);
            }
        }

        function getFolder(type, record, payload) {
            if (twcCompany.Type == type) {
                return nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/Companies/C${record.id.pad(7)}`);

            } else if (twcProfile.Type == type) {
                return nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/Companies/C${record.company.pad(7)}/P${record.id.pad(7)}`);

            } else if (twcSite.Type == type) {
                return nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/Sites/${record.site_id}/${payload.folder}`);

            } else if (twcSds.Type == type) {
                // @@NOTE: same folder used by modules/oTWC_sdsRender.js
                return nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/Sites/${record.site_id}/SDS/${record.srf_name}`);

            } else if (twcSrf.Type == type) {
                // @@NOTE: same folder the portal uses for SRF attachments (ui/modules/oTWC_siteRequestUtils.js, saveSiteSrfFile)
                return nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/${record.site_id}/SRF/${record.name}`);

            } else if (twcTrblTkts.Type == type) {
                // @@NOTE: same folder the portal uses for ticket files (ui/modules/oTWC_troubleTicketUtils.js, saveResolutionFile / saveTktImage)
                return nsFileUtils.createFolderIfNotExist(`${twcUtils.ROOT_FILE_FOLDER}/${record.site_id}/TTK/${record.id}`);

            } else {
                throw new Error(`Invalid type: ${type}`);
            }
        }

        return {
            onRequest: uis.onRequest
        }
    });
