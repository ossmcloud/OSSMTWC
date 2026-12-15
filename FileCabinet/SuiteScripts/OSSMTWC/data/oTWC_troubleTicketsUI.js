/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['N/runtime', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', './oTWC_utils.js', '../O/controls/oTWC_ui_ctrl.js', './oTWC_configUIFields.js', './oTWC_file.js', './oTWC_fileType.js', './oTWC_troubleTickets.js', './oTWC_fileUI.js', './oTWC_icons.js', './oTWC_config.js'],
    (runtime, core, coreSQL, twcUtils, twcUI, configUIFields, twcFile, twcFileType, twcTrblTkts, twcFileUI, twcIcons, twcConfig) => {
        var _safUrl = null;
        var _allowedSafTypes = null;


        function getTicketsTableFields() {
            var ticketFields = [
                //{ field: twcTrblTkts.Fields.CASE_REFERENCE },
                { field: 'name' },
                { field: twcTrblTkts.Fields.SUBMITTED },
                { field: twcTrblTkts.Fields.SITE },
                // { field: twcSite.Fields.ADDRESS_COUNTY },
                // { field: twcSite.Fields.ADDRESS_REGION },
                { field: twcTrblTkts.Fields.ASSIGNED_TO },
                { field: twcTrblTkts.Fields.PRIORITY },
                // { field: twcTrblTkts.Fields.AUTHOR_PHONE_NUMBER },
                { field: twcTrblTkts.Fields.CATEGORY },
                { field: twcTrblTkts.Fields.CUSTOMER },
                { field: twcTrblTkts.Fields.STATUS }
            ];
            return ticketFields;
        }



        function getTKTExistingTktsPanels(dataSource, userInfo) {
            var tktLink = core.url.script('oTWC_troubleTicket_sl');
            var tktDetails = { id: 'trbl-ticket', title: `Existing Trouble Tickets`, collapsed: true, fields: [] };

            var whereClause = `where ${twcTrblTkts.Fields.SITE} = ${dataSource.siteId} `;
            var orderBy = `${twcTrblTkts.Fields.SUBMITTED} desc`;

            // @@NOTE: TWC Employees can see everything (empty filter), same visibility rules as the Trouble Ticket list (this was a copy of them, out of step:
            //         contractors could not see the tickets they raised, client issue RED FM), see oTWC_config.js: getTktAccessFilter
            whereClause += twcConfig.getTktAccessFilter(userInfo);

            var tktList = twcTrblTkts.select({ where: whereClause, orderBy: orderBy, useNames: true })


            tktDetails.fields.push({
                id: `${twcTrblTkts.Type}`, label: 'Trouble Ticket Details',
                fields: {
                    ['name']: { title: 'Ticket ID', link: { url: tktLink + '&recId=${id}', valueField: 'id' } },
                    [twcTrblTkts.Fields.SUBMITTED]: 'SUBMITTED',
                    [twcTrblTkts.Fields.AUTHOR]: 'AUTHOR',
                    [twcTrblTkts.Fields.CATEGORY]: 'CATEGORY',
                    [twcTrblTkts.Fields.ASSIGNED_TO]: 'ASSIGNED_TO',
                    [twcTrblTkts.Fields.PRIORITY]: 'PRIORITY',
                    [twcTrblTkts.Fields.CUSTOMER]: 'CUSTOMER',
                    [twcTrblTkts.Fields.STATUS]: 'STATUS',
                },
                dataSource: tktList,
                FieldsInfo: twcTrblTkts.FieldsInfo,
                readOnly: true,

            });

            configUIFields.formatPanelFields(dataSource, tktDetails);

            return tktDetails;
        }

        function getTKPanelInfo(dataSource, userInfo) {
            var fieldGroup = { id: 'trbl-tkts-details', title: (dataSource.id) ? `Trouble Ticket [${dataSource.name}]` : 'Create New Trouble Ticket or Provide Safety / Security Feedback', collapsed: false, controls: [] };

            var newDetailsInfo = { id: 'trbl-tkts-add-new', fields: [] };
            fieldGroup.controls.push(newDetailsInfo);

            var customers = twcUtils.getCustomers(userInfo, { srf: dataSource });
            var raisingCompanies = [];
            if (userInfo.isEmployee) {
                // @@NOTE: a ticket can be raised by a customer OR a contractor (e.g. contractor only companies like RED FM): the customers only list left
                //         the field blank for TL when the ticket was raised by a contractor (and saving the ticket would then clear it, see oTWC_troubleTicket.js: onSave)
                raisingCompanies = twcUtils.getCompaniesSrf(userInfo);
            } else {
                // @@NOTE: if user is not TL employee than the raising company is the profile's company
                raisingCompanies.push({ value: userInfo.companyProfile.id, text: userInfo.companyProfile.name, });
            }

            

            var author = dataSource[twcTrblTkts.Fields.AUTHOR] || userInfo.profile
            var profileCompany = dataSource[twcTrblTkts.Fields.CUSTOMER] || twcUtils.getTktCompanyProfiles(author);
            // @@NOTE: always keep the saved raising company in the drop down (e.g. company since made inactive), otherwise it shows blank and is cleared on save
            if (dataSource.id && profileCompany && !raisingCompanies.find(c => { return c.value == profileCompany; })) {
                raisingCompanies.unshift({ value: profileCompany, text: dataSource[twcTrblTkts.Fields.CUSTOMER + '_name'] || '???' });
            }


            var authors = twcUtils.getTktProfiles(userInfo, profileCompany)

            var statuses = twcUtils.getTicketStatus();
            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.STATUS, label: 'Status', disabled: !userInfo.isEmployee, dataSource: statuses, value: dataSource[twcTrblTkts.Fields.STATUS] || statuses[0].value, allowAll: false })
            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.SUBMITTED, label: 'Submitted', lineBreak: false, readOnly: true })
            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.CATEGORY, label: 'Category', lineBreak: true, value: dataSource[twcTrblTkts.Fields.CATEGORY], readOnly: true })
            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.CUSTOMER, label: 'Raising Company', dataSource: raisingCompanies, value: profileCompany, disabled: !userInfo.isEmployee })
            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.AUTHOR, label: 'Logged by', dataSource: authors, value: author, disabled: true })
            if (customers.length > 1) {
                newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.ON_BEHALF, label: 'Raised on Behalf', dataSource: customers })
            }
            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.REPORT_ISSUE__WORKS_REQUIRED, lineBreak: true, width: '100%', rows: 5, label: 'Report Issue / Works Required', mandatory: true })

            configUIFields.formatPanelFields(dataSource, fieldGroup);

            return fieldGroup;
        }

        // @@NOTE: Issue 209: the assessment is managed on the support case and synced back to the ticket (oTWC_support_case_ue.js: updateAssessment)
        //         so it is read only here, and only shown to TL (internal) users (getTKTUIPanels)
        function getTKPanelAssessment(dataSource, userInfo) {
            var fieldGroup = { id: 'trbl-tkts-assessment', title: 'Assessment (managed on the Support Case)', collapsed: false, controls: [] };

            var assignedToComp = dataSource.custrecord_twc_trbl_tkt_assigned_to_comp
            var assignedTo = dataSource.custrecord_twc_trbl_tkt_assigned_to

            var compProfiles = [];
            if (assignedToComp) {
                compProfiles = twcUtils.getProfiles({ company: assignedToComp, canAttend: false })
            }

            var newDetailsInfo = { id: 'trbl-tkts-assessment-info', fields: [] };
            fieldGroup.controls.push(newDetailsInfo);

            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.ASSESSED, label: 'Assessed', readOnly: true })
            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.CATEGORY, label: 'Category', readOnly: true })
            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.PRIORITY, lineBreak: true, label: 'Priority', readOnly: true })
            // newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.ASSIGNED_TO_COMPANY, label: 'Assigned To Company', readOnly: true })
            // newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.ASSIGNED_TO, value: assignedTo, dataSource: compProfiles, lineBreak: true, label: 'Assigned To', readOnly: true })
            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.WORKS_REQUIRED, lineBreak: true, width: '100%', rows: 5, label: 'Work Required', readOnly: true })

            configUIFields.formatPanelFields(dataSource, fieldGroup);

            return fieldGroup;
        }

        function getTKPanelResolution(dataSource, userInfo) {
            var fieldGroup = { id: 'trbl-tkts-resolution', title: 'Resolution', collapsed: false, controls: [] };

            var newDetailsInfo = { id: 'trbl-tkts-resolution-info', fields: [] };
            fieldGroup.controls.push(newDetailsInfo);

            // @@NOTE: TL users: undefined (NOT false) so the page view / edit mode applies (O/controls/oTWC_ui_fieldPanel.js only sets readOnly when it is undefined)
            //         readOnly: false made the fields editable in view mode; non TL users: always read only
            var nonTwcReadOnly = userInfo.isEmployee ? undefined : true;

            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.RESOLUTION_COMPLETION_DATE, label: 'Resolution Completion Date', readOnly: nonTwcReadOnly })
            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.PLANNED_RESOLUTION_DATE, lineBreak: true, label: 'Planned Resolution Date', width: '175px', readOnly: nonTwcReadOnly })
            newDetailsInfo.fields.push({ id: twcTrblTkts.Fields.RESOLUTION_DESCRIPTION, lineBreak: true, width: '100%', rows: 5, label: 'CA Taken incl Root Cause', readOnly: nonTwcReadOnly })

            configUIFields.formatPanelFields(dataSource, fieldGroup);

            return fieldGroup;
        }

        function getTKPanelSubmit(dataSource, userInfo) {
            var fieldGroup = { id: 'trbl-tkts-submit', collapsed: false, controls: [] };
            var submitField = { id: 'trbl-tkts-submit-info', fields: [] };
            fieldGroup.controls.push(submitField);
            submitField.fields.push({ type: twcUI.CTRL_TYPE.BUTTON, id: 'tk-submit', value: 'Submit' });
            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }

        function getTKPanelFiles(dataSource, userInfo) {
            var fieldGroup = { id: 'trbl-tkts-workflow-files', title: 'Resolution Files', collapsed: false, controls: [] };
            var resolutionFilesInfo = { id: 'trbl-tkts-files', collapsed: false, fields: [] };
            fieldGroup.controls.push(resolutionFilesInfo);
            resolutionFilesInfo.fields.push({
                id: `${twcFile.Type}`, label: 'Resolution Files',
                fields: {
                    [twcFile.Fields.CREATED]: 'Uploaded Date',
                    [twcFile.Fields.NAME]: 'File Name',
                    [twcFile.Fields.R_TYPE + '_name']: 'Type',
                    [twcFile.Fields.DESCRIPTION]: { title: 'Description', nullText: '' },
                    ['preview_link']: { title: '', noFilter: true, styles: { width: '50px' } }
                },
                dataSource: twcUtils.getTktImages(dataSource, 'T'),
                FieldsInfo: twcFile.FieldsInfo,
                showToolbar: false,
            });
            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }

        function getTKOpenPictures(dataSource, userInfo) {
            var fieldGroup = { id: 'trbl-tkts-open-files', title: 'Open Ticket Files', collapsed: false, controls: [] };
            var openFilesInfo = { id: 'trbl-tkts-files', collapsed: false, fields: [] };
            fieldGroup.controls.push(openFilesInfo);
            openFilesInfo.fields.push({
                id: `${twcFile.Type}`, label: 'Open Ticket Files',
                fields: {
                    [twcFile.Fields.CREATED]: 'Uploaded Date',
                    [twcFile.Fields.NAME]: 'File Name',
                    [twcFile.Fields.R_TYPE + '_name']: 'Type',
                    [twcFile.Fields.DESCRIPTION]: { title: 'Description', nullText: '' },
                    ['preview_link']: { title: '', noFilter: true, styles: { width: '50px' } }
                },
                // dataSource: twcUtils.getTktImages(dataSource,'F'),
                dataSource: dataSource.tempOpenFiles || twcUtils.getTktImages(dataSource, 'F'),
                FieldsInfo: twcFile.FieldsInfo,
                showToolbar: true,
                showEditDelete: true,
                newToolBarButton: `
                    <div class="twc-table-toolbar-button">
                        <div style="vertical-align: bottom; padding-bottom: 1px;">
                            ${twcIcons.get('addNew', 16)}
                        </div>
                        <div>
                            ADD FILE
                        </div>
                    </div>
                `
            });
            configUIFields.formatPanelFields(dataSource, fieldGroup);
            return fieldGroup;
        }


        function getTKTUIPanels(dataSource, userInfo) {
            if (!dataSource) { dataSource = {}; }
            dataSource.Type = twcTrblTkts.Type;

            var fieldGroups = [];

            fieldGroups.push(getTKPanelInfo(dataSource, userInfo));
            fieldGroups.push(getTKOpenPictures(dataSource, userInfo))

            if (userInfo.isEmployee) {
                // @@NOTE: Issue 209: read only (synced from the case), so nothing to show on a new ticket
                if (dataSource.id) { fieldGroups.push(getTKPanelAssessment(dataSource, userInfo)); }
                fieldGroups.push(getTKPanelResolution(dataSource, userInfo));
                if (dataSource?.id) {
                    fieldGroups.push(getTKPanelFiles(dataSource, userInfo));
                }
            } else {
                // @@NOTE: external users see the Resolution panel (read only) on any existing ticket, whatever its status (client request: they need to see
                //         the Planned Resolution Date before the ticket is resolved); it was only shown once Resolved. Not shown while creating a new ticket (nothing to show)
                if (dataSource.id) {
                    fieldGroups.push(getTKPanelResolution(dataSource, userInfo));
                }
            }

            if (!dataSource.id) { fieldGroups.push(getTKPanelSubmit(dataSource)) }

            fieldGroups.push(getTKTExistingTktsPanels(dataSource, userInfo));
            return fieldGroups;
        }

        function getTktChildRecord(tkt, childRecord, userInfo) {
            var fieldGroup = [];

            if (childRecord.type == twcFileUI.RecordType) {
                fieldGroup = twcFileUI.getUIFields(childRecord, userInfo, { recordType: twcTrblTkts.Type, filters: { [twcFileType.Fields.IMAGE]: 'T' }, accept: '.jpg' });
            } else {
                throw new Error(`No Child Record Found in payload (type: ${childRecord.type})`)
            }
            return fieldGroup;
        }

        return {

            getTicketsTableFields: getTicketsTableFields,
            getTKTInfoPanels: getTKTUIPanels,
            getTktChildRecord: getTktChildRecord,
            getTKOpenPictures: getTKOpenPictures,

            getTktListPanel: getTKTExistingTktsPanels
        }
    });

