/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['N/runtime', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', './oTWC_utils.js', './oTWC_company.js', './oTWC_profile.js', './oTWC_profileUI.js', './oTWC_file.js', './oTWC_fileUI.js', './oTWC_configUIFields.js', '../O/controls/oTWC_ui_ctrl.js', './oTWC_profileCompany.js', './oTWC_icons.js', './oTWC_config.js'],
    (runtime, core, coreSQL, twcUtils, twcCompany, twcProfile, twcProfileUI, twcFile, twcFileUI, configUIFields, twcUI, twcProfileCompany, twcIcons, twcConfig) => {

        const TEST_COLLAPSED = false;

        function getCompanyInfoPanels(pageData) {
            var dataSource = pageData.profileInfo;
            var userInfo = pageData.userInfo;

            dataSource.Type = twcCompany.Type;
            var fieldGroups = [];
            fieldGroups.push(getCompanyInfoPanels_mainInfo(dataSource, userInfo, pageData.editMode));
            fieldGroups.push(getCompanyInfoPanels_accreditationInfo(dataSource, userInfo, pageData.editMode));
            fieldGroups.push(getCompanyInfoPanels_insuranceInfo(dataSource, userInfo, pageData.editMode));
            fieldGroups.push(getCompanyInfoPanels_acl(dataSource, userInfo, pageData.editMode));
            fieldGroups.push(getCompanyInfoPanels_documents(dataSource, userInfo, pageData.editMode));
            fieldGroups.push(getCompanyInfoPanels_profiles(dataSource, userInfo, pageData.editMode));
            return fieldGroups;

        }

        function getCompanyInfoPanels_mainInfo(dataSource, userInfo, editMode) {
            var fieldGroup = { id: 'company-main-info', title: 'Main Information', renderAsTable: { width: '100%', 'table-layout': 'auto' }, collapsed: false, controls: [] };

            var basicInfo = { id: 'company-main-info-basic', fields: [] };
            fieldGroup.controls.push(basicInfo);

            basicInfo.fields.push({ id: 'id', width: '75px', label: 'TL ID', readOnly: true })
            basicInfo.fields.push({ id: twcCompany.Fields.NAME, width: 'calc(100% - 80px)', label: 'Name', readOnly: true, lineBreak: true })
            // basicInfo.fields.push({ id: twcCompany.Fields.COMPANY_TYPE, width: '150px', label: 'Company Type', readOnly: true })
            basicInfo.fields.push({ id: twcCompany.Fields.COMPANY_NUMBER, width: '150px', label: 'Company Number', readOnly: true })
            basicInfo.fields.push({ id: twcCompany.Fields.REGISTERED_OFFICE, width: 'calc(100% - 310px)', label: 'Registered Office', readOnly: true, lineBreak: true })

            // basicInfo.fields.push({ id: twcCompany.Fields.SAF_AUTO_APPROVE, label: 'SAF Auto Approve', readOnly: true })
            // basicInfo.fields.push({ id: twcCompany.Fields.ON_LINE_LICENCING, label: 'On-Line Licensing', readOnly: true, lineBreak: true })

            // @@NOTE: client request (NEXUS permissions): Company Address is the ONLY company field that can be edited in NEXUS (by anyone, employees included)
            //         every other field is read-only here and saveCompanyProfile (ui/modules/oTWC_companyProfileUtils.js) only writes the Company Address
            var accountingInfo = { id: 'company-main-info-accounting', fields: [] };
            accountingInfo.fields.push({ id: twcCompany.Fields.COMPANY_ADDRESS, width: '100%', rows: 5, label: 'Company Address', lineBreak: true })
            fieldGroup.controls.push(accountingInfo);


            var companyFlags = { id: 'company-main-info-flags', fields: [] };
            companyFlags.fields.push({ id: twcCompany.Fields.SAF_AUTO_APPROVE, label: 'SAF Auto Approve', readOnly: true, lineBreak: true })
            //companyFlags.fields.push({ id: twcCompany.Fields.ON_LINE_LICENCING, label: 'On-Line Licensing', readOnly: true, lineBreak: true })
            fieldGroup.controls.push(companyFlags);


            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }


        function getCompanyInfoPanels_insuranceInfo(dataSource, userInfo, editMode) {
            var fieldGroup = { id: 'company-insurance', title: 'Insurance Info', collapsed: !editMode, controls: [] };

            var basicInfo = { id: 'company-insurance-info', fields: [] };
            fieldGroup.controls.push(basicInfo);
            basicInfo.fields.push({ id: twcCompany.Fields.INSURER, readOnly: true, label: 'Insurer', width: '100%', lineBreak: true })

            basicInfo.fields.push({ id: twcCompany.Fields.EL_STATUS, label: 'Status', width: '150px', readOnly: true })
            basicInfo.fields.push({ id: twcCompany.Fields.EL_AVAILABLETYPE, readOnly: true, width: '100px', label: 'EL Available/Type' })
            basicInfo.fields.push({ id: twcCompany.Fields.EL_LIMIT, readOnly: true, width: '100px', label: 'EL Limit' })
            basicInfo.fields.push({ id: twcCompany.Fields.EL_LIMIT_CURRENCY, readOnly: true, width: '100px', label: 'EL Currency', value: dataSource[twcCompany.Fields.EL_LIMIT_CURRENCY] })
            basicInfo.fields.push({ id: twcCompany.Fields.EL_EXPIRY, readOnly: true, label: 'EL Expiry', lineBreak: true, ...(dataSource[twcCompany.Fields.EL_STATUS] === 2 ? { mandatory: true } : {}) })

            basicInfo.fields.push({ id: twcCompany.Fields.PL_STATUS, label: 'Status', width: '150px', readOnly: true })
            basicInfo.fields.push({ id: twcCompany.Fields.PL_AVAILABLETYPE, readOnly: true, width: '100px', label: 'PL Available/Type' })
            basicInfo.fields.push({ id: twcCompany.Fields.PL_LIMIT, readOnly: true, width: '100px', label: 'PL Limit' })
            basicInfo.fields.push({ id: twcCompany.Fields.PL_LIMIT_CURRENCY, readOnly: true, width: '100px', label: 'PL Currency', value: dataSource[twcCompany.Fields.PL_LIMIT_CURRENCY] })
            basicInfo.fields.push({ id: twcCompany.Fields.PL_EXPIRY, readOnly: true, label: 'PL Expiry', lineBreak: true, ...(dataSource[twcCompany.Fields.PL_STATUS] === 2 ? { mandatory: true } : {}) })

            basicInfo.fields.push({ id: twcCompany.Fields.PI_STATUS, label: 'Status', width: '150px', readOnly: true })
            basicInfo.fields.push({ id: twcCompany.Fields.PI_AVAILABLETYPE, readOnly: true, width: '100px', label: 'PI Available/Type' })
            basicInfo.fields.push({ id: twcCompany.Fields.PI_LIMIT, readOnly: true, width: '100px', label: 'PI Limit' })
            basicInfo.fields.push({ id: twcCompany.Fields.PI_LIMIT_CURRENCY, readOnly: true, width: '100px', label: 'PI Currency', value: dataSource[twcCompany.Fields.PI_LIMIT_CURRENCY] })
            basicInfo.fields.push({ id: twcCompany.Fields.PI_EXPIRY, readOnly: true, label: 'PI Expiry', lineBreak: true, ...(dataSource[twcCompany.Fields.PI_STATUS] === 2 ? { mandatory: true } : {}) })

            var basicInfo2 = { id: 'company-insurance-info-2', fields: [] };
            fieldGroup.controls.push(basicInfo2);
            basicInfo2.fields.push({ id: twcCompany.Fields.RESTRICTIONS, readOnly: true, label: 'Restriction', width: '100%', rows: 7, lineBreak: true })

            var basicInfo3 = { id: 'company-insurance-info-3', fields: [] };
            fieldGroup.controls.push(basicInfo3);
            basicInfo3.fields.push(
                getCompanyInfoPanels_documentTable({
                    label: 'Insurance Files',
                    filters: {
                        'custrecord_twc_file_rectype': 'customrecord_twc_company',
                        'custrecord_twc_file_recid': dataSource.id,
                        'custrecord_twc_file_type_insurance': 'T',
                        'custrecord_twc_file_status': { op: '!=', value: twcUtils.FileStatus.Superseded }
                    }
                }, userInfo, editMode)
            );

            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }

        function getCompanyInfoPanels_accreditationInfo(dataSource, userInfo, editMode) {
            var fieldGroup = { id: 'company-accreditation', title: 'Accreditation Info', collapsed: false, controls: [] };

            var basicInfo = { id: 'company-accreditation-info', fields: [] };
            fieldGroup.controls.push(basicInfo);
            basicInfo.fields.push({ id: twcCompany.Fields.ACCREDITATION_STATUS, width: '150px', label: 'Status', readOnly: true })
            basicInfo.fields.push({ id: twcCompany.Fields.ACCREDITATION_SUBMITTED, label: 'Submitted', readOnly: true })
            basicInfo.fields.push({ id: twcCompany.Fields.ACCREDITATION_APPROVED, label: 'Approved', readOnly: true })
            basicInfo.fields.push({ id: twcCompany.Fields.ACCREDITED_CONTRACTOR_COMMENCEMENT, label: 'Commencement', readOnly: true })
            basicInfo.fields.push({ id: twcCompany.Fields.ACCREDITED_CONTRACTOR_EXPIRY, label: 'Expiry', readOnly: true })
            basicInfo.fields.push({ id: twcCompany.Fields.ACCREDITATION_STATUS_COMMENT, label: 'Comment', width: '100%', readOnly: true, lineBreak: true })

            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }


        function getCompanyInfoPanels_documents(dataSource, userInfo, editMode) {
            var fieldGroup = { id: 'company-document', title: 'H&S / Method Statements', collapsed: true, controls: [] };

            var basicInfo = { id: 'company-document-list', fields: [] };
            fieldGroup.controls.push(basicInfo);

            basicInfo.fields.push(
                getCompanyInfoPanels_documentTable({
                    label: 'Contractor Files',
                    filters: {
                        'custrecord_twc_file_rectype': 'customrecord_twc_company',
                        'custrecord_twc_file_recid': dataSource.id,
                        'custrecord_twc_file_type_insurance': 'F',
                        'custrecord_twc_file_status': { op: '!=', value: twcUtils.FileStatus.Superseded }
                    },
                    // @@NOTE: client request (NEXUS permissions): H&S / Method Statement files can be set to Superseded ('supersede' row action,
                    //         ui/js/oTWC_companyProfile.js -> post 'supersede-file', ui/modules/oTWC_companyProfileUtils.js: supersedeCompanyFile)
                    supersede: true
                }, userInfo, editMode)
            );
            // basicInfo.fields.push({
            //     id: `${twcFile.Type}`, label: 'Contractor Files',
            //     fields: {
            //         ['preview_link']: { title: '', noFilter: true, noSort: true, styles: { width: '50px' } },
            //         [twcFile.Fields.CREATED]: { title: 'Uploaded', type: 'date', styles: { width: '120px' } },
            //         [twcFile.Fields.STATUS + '_name']: { title: 'Status', styles: { width: '120px', 'padding': '3px' } },
            //         [twcFile.Fields.R_TYPE + '_name']: { title: 'Type', styles: { width: '150px' } },
            //         [twcFile.Fields.NAME]: { title: 'File Name', styles: { width: '350px' } },
            //         [twcFile.Fields.REVISION]: { title: 'Rev.', nullText: '', noFilter: true, styles: { width: '70px', 'text-align': 'center' } },
            //         [twcFile.Fields.DESCRIPTION]: { title: 'Description', nullText: '' },

            //     },
            //     dataSource: twcUtils.getFiles({
            //         filters: {
            //             'custrecord_twc_file_rectype': 'customrecord_twc_company',
            //             'custrecord_twc_file_recid': dataSource.id,
            //             'custrecord_twc_file_type_insurance': 'F'
            //         }
            //     }),
            //     FieldsInfo: twcFile.FieldsInfo,
            //     showToolbar: true,
            //     readOnly: editMode || (userInfo.permission.lvl < 3),
            //     onColumnInit: (tbl, col) => {
            //         if (col.id == (twcFile.Fields.STATUS + '_name')) {
            //             col.formatValue = (v, fv, d) => {
            //                 return twcUtils.getFileStatusHtml(d[twcFile.Fields.STATUS], 'twc-record-status-row')
            //             }
            //         }
            //     }
            // });

            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }

        function getCompanyInfoPanels_profiles(dataSource, userInfo, editMode) {
            var fieldGroup = { id: 'company-profiles', title: 'Profiles', collapsed: editMode, controls: [] };

            var basicInfo = { id: 'company-profile-list', fields: [] };
            fieldGroup.controls.push(basicInfo);


            basicInfo.fields.push({
                id: `${twcProfile.Type}`, label: 'Company Profile List',
                fields: {
                    [twcProfile.Fields.NAME]: 'Name',
                    // @@NOTE: the profile (home) company is needed to flag profiles linked to this company via customrecord_twc_profilec (see onColumnInit)
                    [twcProfile.Fields.COMPANY]: { hide: true },
                    [twcProfile.Fields.E_MAIL]: { hide: true },
                    [twcProfile.Fields.PHONE]: { hide: true },
                    [twcProfile.Fields.POSITION]: 'Position',
                    [twcProfile.Fields.COMPANY_DESIGNATED_CONTACT]: { title: 'Company Designated Contact', nullText: '' },
                    [twcProfile.Fields.ACCREDITATION_STATUS]: 'Accreditation Status',
                    [twcProfile.Fields.USER_ACTION_NEEDED]: { title: 'User Action needed', type: 'bool', nullText: '' },
                    [twcProfile.Fields.PICW_ACCEPTABLE]: { title: 'PICW', type: 'bool' },

                    [twcProfile.Fields.CLIMBER_CERTIFIED_STATUS]: { title: 'Climber', nullText: '' },
                    [twcProfile.Fields.CLIMBER_CERTIFIED_EXPIRY]: { hide: true },
                    [twcProfile.Fields.RESCUE_CERTIFIED_STATUS]: { title: 'Rescue', nullText: '' },
                    [twcProfile.Fields.RESCUE_CERTIFIED_EXPIRY]: { hide: true },
                    [twcProfile.Fields.RF_CERTIFIED_STATUS]: { title: 'RF', nullText: '' },
                    [twcProfile.Fields.RF_CERTIFIED_EXPIRY]: { hide: true },
                    [twcProfile.Fields.ROOFTOP_CERTIFIED_STATUS]: { title: 'Rooftop', nullText: '' },
                    [twcProfile.Fields.ROOFTOP_CERTIFIED_EXPIRY]: { hide: true },
                    [twcProfile.Fields.ELECTRICIAN_CERTIFIED_STATUS]: { title: 'Electrician', nullText: '' },
                    [twcProfile.Fields.ELECTRICIAN_CERTIFIED_EXPIRY]: { hide: true },
                    [twcProfile.Fields.DRONE_CERTIFIED_STATUS]: { title: 'Drone', nullText: '' },
                    [twcProfile.Fields.DRONE_CERTIFIED_EXPIRY]: { hide: true },
                    [twcProfile.Fields.SAFE_PASS_STATUS]: { title: 'Safe Pass', nullText: '' },
                    [twcProfile.Fields.SAFE_PASS_EXPIRY]: { hide: true },



                },
                // @@NOTE: external (non-employee) users do not see profiles that are No Longer Active (PROFILE_ACCREDITATION_STATUS.Inactive)
                //         NVL so that profiles with no accreditation status are still shown
                //         profiles linked to this company (customrecord_twc_profilec) are listed as well as the ones with this company as home company
                where: (userInfo.isEmployee)
                    ? `and ${twcProfileCompany.getProfileCompanyWhere(dataSource.id)}`
                    : `and ${twcProfileCompany.getProfileCompanyWhere(dataSource.id)} and NVL(${twcProfile.Fields.ACCREDITATION_STATUS}, 0) != ${twcUtils.ProfileAccreditationStatus.Inactive}`,
                FieldsInfo: twcProfile.FieldsInfo,
                showToolbar: true,
                readOnly: editMode || !twcConfig.hasPermissionLevel(userInfo.permission, twcConfig.PERMISSION_LEVEL.FULL),   // @@NOTE: FULL permission to add / edit (also enforced on post save-child-record)
                // @@NOTE: client request (NEXUS permissions): NO ONE can delete a profile from NEXUS (employees included), see saveCompanyChildRecord
                showEditDelete: { noDelete: true },
                onColumnInit: (tbl, col) => { // @@NOTE: Commented this code as we don't have the Status columns on the Profile View. 
                    if (col.id == (twcProfile.Fields.CLIMBER_CERTIFIED_STATUS + '_name') ||
                        col.id == (twcProfile.Fields.RESCUE_CERTIFIED_STATUS + '_name') ||
                        col.id == (twcProfile.Fields.RF_CERTIFIED_STATUS + '_name') ||
                        col.id == (twcProfile.Fields.ROOFTOP_CERTIFIED_STATUS + '_name') ||
                        col.id == (twcProfile.Fields.ELECTRICIAN_CERTIFIED_STATUS + '_name') ||
                        col.id == (twcProfile.Fields.DRONE_CERTIFIED_STATUS + '_name') ||
                        col.id == (twcProfile.Fields.SAFE_PASS_STATUS + '_name')) {

                        col.styles = { width: '130px' };
                        col.formatValue = (v, fv, d) => {
                            return twcProfile.getCertStatusHtml(v, d[col.id.replace('_sts_name', '_exp')])
                        }
                    } else if (col.id == twcProfile.Fields.NAME) {
                        // @@NOTE: profiles can be linked to multiple companies (customrecord_twc_profilec), flag the ones where this is not their primary (home) company
                        var infoIcon = twcIcons.get('info', 14);
                        col.formatValue = (v, fv, d) => {
                            if (d[twcProfile.Fields.COMPANY] == dataSource.id) { return v; }
                            return `${v} <span title="this is not the profile primary company" style="display: inline-block; vertical-align: middle; cursor: help;">${infoIcon}</span>`;
                        }
                    } else if (col.id == (twcProfile.Fields.ACCREDITATION_STATUS + '_name')) {
                        col.formatValue = (v, fv, d) => {
                            col.styles = { width: '200px', 'text-align': 'center' };
                            return twcProfile.getAccreditationStatusHtml(v)
                        }
                    }
                }
            });

            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }

        function getCompanyInfoPanels_acl(dataSource, userInfo, editMode) {
            var companyProfile = {
                id: dataSource.id,
                isVendor: (dataSource[twcCompany.Fields.CONTRACTOR_FLAG] == twcUtils.CONTRACTOR_FLAG.Contractor || dataSource[twcCompany.Fields.CONTRACTOR_FLAG] == twcUtils.CONTRACTOR_FLAG.SubContractor),
                isCustomer: dataSource[twcCompany.Fields.CUSTOMER_FLAG] == twcUtils.CUSTOMER_FLAG.Customer
            }
            companyProfile.isBoth = companyProfile.isVendor && companyProfile.isCustomer;

            // @@NOTE: client request: every association list is labelled (it was only labelled for companies that are customer AND contractor)
            //              contractor: Associated Customers, Associated Sub-Contractors
            //              customer:   Associated Contractors, Associated Sub-Contractors (the sub-contractors of its contractors, with the contractor)
            //              both:       all of the above
            var fieldGroup = { id: 'company-acl', title: 'Associated Companies', collapsed: true, controls: [] };

            if (companyProfile.isVendor) {
                var customersInfo = { id: 'company-acl-list-customers', title: 'Associated Customers', fields: [] };
                fieldGroup.controls.push(customersInfo);
                customersInfo.fields.push(getCompanyInfoPanels_acl_list(userInfo, companyProfile, 'customer'));
            }
            if (companyProfile.isCustomer) {
                var contractorsInfo = { id: 'company-acl-list-contractors', title: 'Associated Contractors', fields: [] };
                fieldGroup.controls.push(contractorsInfo);
                contractorsInfo.fields.push(getCompanyInfoPanels_acl_list(userInfo, companyProfile, 'vendor'));
            }
            if (companyProfile.isVendor || companyProfile.isCustomer) {
                var subContractorsInfo = { id: 'company-acl-list-sub-contractors', title: 'Associated Sub-Contractors', fields: [] };
                fieldGroup.controls.push(subContractorsInfo);
                // @@NOTE: a contractor lists its own sub-contractors, a customer the sub-contractors of its contractors (both: its own sub-contractors, as before)
                subContractorsInfo.fields.push(getCompanyInfoPanels_acl_list(userInfo, companyProfile, companyProfile.isVendor ? 'sub contractor' : 'customer sub contractor'));
            }
            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }

        function getCompanyInfoPanels_acl_list(userInfo, companyProfile, listType) {
            var aclList = [];
            if (listType == 'customer') {
                aclList = coreSQL.run(`
                    select  acl.id, c.name, ${twcCompany.Fields.ACCREDITATION_STATUS} as accreditation_status_id, BUILTIN.DF(c.${twcCompany.Fields.ACCREDITATION_STATUS}) as accreditation_status, 
                            ${twcCompany.Fields.ACCREDITATION_STATUS_COMMENT} as accreditation_status_note,
                            ${twcCompany.Fields.ACCREDITED_CONTRACTOR_EXPIRY} as accredited_contractor_expiry
                    from    customrecord_twc_acl acl
                    join    ${twcCompany.Type} c on c.id = acl.custrecord_twc_acl_cust
                    where   custrecord_twc_acl_cont = ${companyProfile.id}
                    order by c.name
                `)
            } else if (listType == 'vendor') {
                aclList = coreSQL.run(`
                    select  acl.id, c.name, ${twcCompany.Fields.ACCREDITATION_STATUS} as accreditation_status_id, BUILTIN.DF(c.${twcCompany.Fields.ACCREDITATION_STATUS}) as accreditation_status, 
                            ${twcCompany.Fields.ACCREDITATION_STATUS_COMMENT} as accreditation_status_note,
                            ${twcCompany.Fields.ACCREDITED_CONTRACTOR_EXPIRY} as accredited_contractor_expiry
                    from    customrecord_twc_acl acl
                    join    ${twcCompany.Type} c on c.id = acl.custrecord_twc_acl_cont
                    where   custrecord_twc_acl_cust = ${companyProfile.id}
                    order by c.name
                `)
            } else if (listType == 'customer sub contractor') {
                // @@NOTE: customer: the sub-contractors of the contractors on its ACL (customrecord_twc_acl), contractor_name = the contractor they work for
                aclList = coreSQL.run(`
                    select  ascl.id, c.name, cont.name as contractor_name,
                            c.${twcCompany.Fields.ACCREDITATION_STATUS} as accreditation_status_id, BUILTIN.DF(c.${twcCompany.Fields.ACCREDITATION_STATUS}) as accreditation_status,
                            c.${twcCompany.Fields.ACCREDITATION_STATUS_COMMENT} as accreditation_status_note,
                            c.${twcCompany.Fields.ACCREDITED_CONTRACTOR_EXPIRY} as accredited_contractor_expiry
                    from    customrecord_twc_acl acl
                    join    customrecord_twc_ascl ascl on ascl.custrecord_twc_acl_contractor = acl.custrecord_twc_acl_cont
                    join    ${twcCompany.Type} c on c.id = ascl.custrecord_twc_acl_sub_contractor
                    join    ${twcCompany.Type} cont on cont.id = acl.custrecord_twc_acl_cont
                    where   acl.custrecord_twc_acl_cust = ${companyProfile.id}
                    order by c.name, cont.name
                `)
            } else {
                aclList = coreSQL.run(`
                    select  acl.id, c.name, ${twcCompany.Fields.ACCREDITATION_STATUS} as accreditation_status_id, BUILTIN.DF(c.${twcCompany.Fields.ACCREDITATION_STATUS}) as accreditation_status, 
                            ${twcCompany.Fields.ACCREDITATION_STATUS_COMMENT} as accreditation_status_note,
                            ${twcCompany.Fields.ACCREDITED_CONTRACTOR_EXPIRY} as accredited_contractor_expiry
                    from    customrecord_twc_ascl acl
                    join    ${twcCompany.Type} c on c.id = acl.custrecord_twc_acl_sub_contractor
                    where   custrecord_twc_acl_contractor = ${companyProfile.id}
                    order by c.name
                `)
            }

            return {
                id: 'no-rec-acl-' + listType,
                fields: {
                    name: { title: 'Name', styles: { width: '350px' } },
                    contractor_name: { hide: listType != 'customer sub contractor', title: 'Contractor', nullText: '', styles: { width: '250px' } },
                    accreditation_status: { hide: !userInfo.isEmployee, title: 'Accreditation Status', styles: { width: '200px', 'padding': '3px', 'text-align': 'center' } },
                    accreditation_status_note: { hide: !userInfo.isEmployee, title: 'Accreditation Comments', nullText: '', styles: { 'padding': '3px' } },
                    accredited_contractor_expiry: { hide: !userInfo.isEmployee, title: 'Accredited Contractor Expiry', nullText: '', styles: { width: '250px', 'padding': '3px', 'text-align': 'center' } },
                    // accreditation_status_id: { hide: !userInfo.isEmployee, title: 'Accreditation Status ID', styles: { width: '200px', 'padding': '3px', 'text-align': 'center' }, },
                },
                dataSource: aclList,
                readOnly: true,
                onColumnInit: (tbl, col) => {
                    // Modified the Name Column and add "Not Valid"
                    if (col.id == 'name') {
                        col.formatValue = (v, fv, d) => {
                            if (d.accreditation_status_id != twcUtils.CompanyAccreditationStatus.Accredited) {
                                return `${d.name}` + ` - (Not currently valid for SAF)`;
                            } else {
                                return d.name;
                            }
                        }
                    }
                    if (col.id == 'accreditation_status') {
                        col.formatValue = (v, fv, d) => {
                            return twcUtils.getCompAccredStatusHtml(d.accreditation_status_id, 'twc-record-status-row')
                        }
                    }
                }
            }
        }


        function getCompanyInfoPanels_documentTable(options, userInfo, editMode) {
            return {
                id: `${twcFile.Type}`,
                label: options.label,
                fields: {
                    ['preview_link']: { title: '', noFilter: true, noSort: true, styles: { width: '50px' } },
                    [twcFile.Fields.CREATED]: { title: 'Uploaded', type: 'date', styles: { width: '120px' } },
                    [twcFile.Fields.STATUS + '_name']: { title: 'Status', styles: { width: '120px', 'padding': '3px' } },
                    [twcFile.Fields.R_TYPE + '_name']: { title: 'Type', styles: { width: '150px' } },
                    [twcFile.Fields.NAME]: { title: 'File Name', styles: { width: '350px' } },
                    [twcFile.Fields.REVISION]: { title: 'Rev.', nullText: '', noFilter: true, styles: { width: '70px', 'text-align': 'center' } },
                    [twcFile.Fields.DESCRIPTION]: { title: 'Description', nullText: '' },

                },
                dataSource: twcUtils.getFiles({ filters: options.filters }),
                FieldsInfo: twcFile.FieldsInfo,
                showToolbar: true,
                readOnly: editMode || !twcConfig.hasPermissionLevel(userInfo.permission, twcConfig.PERMISSION_LEVEL.FULL),   // @@NOTE: FULL permission to add / edit (also enforced on post save-child-record)
                // @@NOTE: client request (NEXUS permissions): NO ONE can delete a file from NEXUS (employees included), see saveCompanyChildRecord
                showEditDelete: { noDelete: true, extraActions: options.supersede ? [{ action: 'supersede', icon: 'squareX', color: 'darkorange', title: 'Mark Superseded' }] : [] },
                onColumnInit: (tbl, col) => {
                    if (col.id == (twcFile.Fields.STATUS + '_name')) {
                        col.formatValue = (v, fv, d) => {
                            return twcUtils.getFileStatusHtml(d[twcFile.Fields.STATUS], 'twc-record-status-row')
                        }
                    }
                }
            }
        }

        function getCompanyChildRecord(company, childRecord, userInfo, isInsurance) {
            var fieldGroup = [];
            if (childRecord.type == twcProfile.Type) {
                fieldGroup = twcProfileUI.getUIFields(childRecord, userInfo);
            } else if (childRecord.type == twcFile.Type) {
                var filters = '';
                if (isInsurance) {
                    filters = "and t.custrecord_twc_file_type_insurance = 'T'"
                } else {
                    filters = "and (t.custrecord_twc_file_type_hs= 'T' or t.custrecord_twc_file_type_method = 'T')"
                }
                fieldGroup = twcFileUI.getUIFields(childRecord, userInfo,
                    {
                        company: true,
                        filters: filters
                    }
                );
            } else {
                throw new Error(`No Child Record Found in payload (type: ${childRecord.type})`)
            }
            //configUIFields.formatPanelFields(childRecord, fieldGroup);
            return fieldGroup;
        }


        return {
            getCompanyInfoPanels: getCompanyInfoPanels,
            getCompanyChildRecord: getCompanyChildRecord
            //getCompanyProfilesPanel: getCompanyInfoPanels_documents,

        }
    });

