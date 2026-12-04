/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['N/runtime', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', '../O/controls/oTWC_ui_ctrl.js', './oTWC_icons.js', './oTWC_utils.js', './oTWC_srf.js', './oTWC_srfItem.js', './oTWC_equipmentType.js', './oTWC_file.js', './oTWC_equipment.js'],
    (runtime, core, coreSQL, twcUI, twcIcons, twcUtils, twcSrf, twcSrfItem, twcEquipmentType, twcFile, twcEquipment) => {

        function getUIFields(srf, srfItem, userInfo) {
            //throw new Error(JSON.stringify(core.utils.classToObject(srfItem)))
            var fieldGroup = { id: 'srf-item', title: 'Main', collapsed: false, controls: [] };

            var isNewRecord = !srfItem.id;
            // @@NOTE: if we have a parent is because this ATME is being added with a new TME
            var isNewRecordAtme = (srfItem.stepType == twcSrfItem.StepType.ATME || srfItem.stepType == twcSrfItem.StepType.FEEDER) && srfItem.child;

            var siteInfraStructures = twcUtils.getInfraStructures({ siteId: srf.site }, userInfo.isEmployee);
            var siteStructures = siteInfraStructures.filter(s => { return s.type == twcUtils.InfraType.Structure })
            var siteAccomodations = siteInfraStructures.filter(s => { return s.type == twcUtils.InfraType.Accommodation })
            var voltageTypes = twcUtils.getVoltageTypes(userInfo);
            // @@NOTE: for TME / ATME / FEEDER the structure is picked at SRF level, here we just show it (read-only)
            var srfStructure = srf.get(twcSrf.Fields.STRUCTURE) || srfItem.get(twcSrfItem.Fields.STRUCTURE);

            var basicInfo = { id: 'srf-item-info', title: 'Basic Info', fields: [] };
            fieldGroup.controls.push(basicInfo);

            basicInfo.fields.push({ id: twcSrfItem.Fields.REQUEST_TYPE, label: 'Request Type', mandatory: true, readOnly: (!isNewRecord || isNewRecordAtme) })
            basicInfo.fields.push({ type: twcUI.CTRL_TYPE.TEXT, id: 'srf-equipment', label: 'Equipment', mandatory: true, hide: true, readOnly: true })
            basicInfo.fields.push({ type: twcUI.CTRL_TYPE.BUTTON, id: 'srf-pick-equipment', label: '', value: '...', hide: true });

            if (srfItem.stepType == twcSrfItem.StepType.ATME || srfItem.stepType == twcSrfItem.StepType.FEEDER) {
                if (srfItem.child) {
                    // @@NOTE: if we have a parent is because this ATME is being added with a new TME

                } else {
                    basicInfo.fields.push({ type: twcUI.CTRL_TYPE.TEXT, id: 'srf-tme-equipment', label: 'TME', mandatory: true, readOnly: true })
                    basicInfo.fields.push({ type: twcUI.CTRL_TYPE.BUTTON, id: 'srf-pick-tme-equipment', label: '', value: '...' });
                }
            }

            var itemTypes = twcEquipmentType.lookUp(srfItem.stepType);
            if (srfItem.stepType == twcSrfItem.StepType.GIE) {
                if (siteAccomodations.length == 0) {
                    itemTypes.splice(0, 1);
                }
            }

            basicInfo.fields.push({ id: twcSrfItem.Fields.ITEM_TYPE, label: 'Item Type', mandatory: true, hide: true, dataSource: itemTypes })
            basicInfo.fields.push({ type: twcUI.CTRL_TYPE.BUTTON, id: 'srf-pick-from-library', label: '', value: 'Pick From Library', lineBreak: true });
            basicInfo.fields.push({ type: twcUI.CTRL_TYPE.PANEL, id: 'srf-pick-from-library-msg', styles: { color: 'var(--accent-fore-color)', padding: '7px', display: 'none' } })
            basicInfo.fields.push({ id: twcSrfItem.Fields.DESCRIPTION, label: 'Description', width: '100%' })

            if (srfItem.stepType != twcSrfItem.StepType.FEEDER) {

                var dimensionInfo = { id: 'srf-item-dimension', title: 'Equipment Specifications', hide: isNewRecord, fields: [] };
                fieldGroup.controls.push(dimensionInfo);
                if (srfItem.stepType == twcSrfItem.StepType.GIE) {
                    dimensionInfo.fields.push({ id: twcSrfItem.Fields.STRUCTURE, label: 'Structure', width: '250px', allowAll: false, value: srfItem.get(twcSrfItem.Fields.STRUCTURE), dataSource: siteAccomodations, mandatory: true, noAutoSelect: false });
                } else {
                    dimensionInfo.fields.push({ id: twcSrfItem.Fields.STRUCTURE, label: 'Structure', width: '250px', allowAll: false, value: srfStructure, dataSource: siteStructures, mandatory: true, readOnly: true });
                }
                dimensionInfo.fields.push({ id: twcSrfItem.Fields.MAKE, label: 'Make', mandatory: true })
                dimensionInfo.fields.push({ id: twcSrfItem.Fields.MODEL, label: 'Model', mandatory: true })
                dimensionInfo.fields.push({ id: twcSrfItem.Fields.LENGTH_MM, label: 'Length (mm)', mandatory: true })
                dimensionInfo.fields.push({ id: twcSrfItem.Fields.WIDTH_MM, label: 'Width (mm)', mandatory: true })
                dimensionInfo.fields.push({ id: twcSrfItem.Fields.DEPTH_MM, label: 'Depth (mm)', mandatory: true })
                if (srfItem.stepType != twcSrfItem.StepType.GIE) {
                    dimensionInfo.fields.push({ id: twcSrfItem.Fields.WEIGHT_KG, label: 'Weight (kg)', mandatory: true })
                    dimensionInfo.fields.push({ id: twcSrfItem.Fields.VOLTAGE_TYPE, label: 'Voltage Type', dataSource: voltageTypes, mandatory: true })
                }
                // @@NOTE: location fields (optional), copied to the equipment on submit (modules/oTWC_srfWorkflowEngine.js: initEquipment)
                //         GIE => GIE Location (free text), TME / ATME => Modified Antenna Location is in the Deployment Details section below
                if (srfItem.stepType == twcSrfItem.StepType.GIE) {
                    dimensionInfo.fields.push({ id: twcSrfItem.Fields.GIE_LOCATION, label: 'GIE Location' })
                }
                // @@NOTE: the value must be set here: a control with an explicit type is not populated from the record (oTWC_configUIFields.js: formatPanelFields)
                //         without it, edit / duplicate of an item picked from the library cleared the library entry (and so the equipment 'Use Library' flag, oTWC_srfWorkflowEngine.js: initEquipment)
                dimensionInfo.fields.push({ type: twcUI.CTRL_TYPE.NUMBER, id: twcSrfItem.Fields.EQUIPMENT_LIBRARY, label: 'Eq. Lib', hide: true, value: srfItem.get(twcSrfItem.Fields.EQUIPMENT_LIBRARY) || '' })
            }

            var specInfo = { id: 'srf-item-spec', title: 'Deployment Details', hide: isNewRecord, fields: [] };
            if (srfItem.stepType == twcSrfItem.StepType.TME || srfItem.stepType == twcSrfItem.StepType.ATME) {
                specInfo.fields.push({ id: twcSrfItem.Fields.HEIGHT_ON_TOWER, label: 'Height on Tower', mandatory: true })
                specInfo.fields.push({ id: twcSrfItem.Fields.AZIMUTH, label: 'Azimuth', min: 0, max: 360, mandatory: true })
                specInfo.fields.push({ id: twcSrfItem.Fields.B_END, label: 'B-End', mandatory: true })
                specInfo.fields.push({ id: twcSrfItem.Fields.CUSTOMER_REF, label: 'Customer Ref.', mandatory: true })
                // @@NOTE: Modified Antenna Location (Cabin / Gantry / Rooftop, optional), copied to the equipment on submit
                specInfo.fields.push({ id: twcSrfItem.Fields.MODIFIED_ANTENNA_LOCATION, label: 'Modified Antenna Location', dataSource: twcUtils.getSrfItemLocationTypes() })

            } else if (srfItem.stepType == twcSrfItem.StepType.FEEDER) {
                specInfo.fields.push({ id: twcSrfItem.Fields.STRUCTURE, label: 'Structure', width: '250px', allowAll: false, value: srfStructure, dataSource: siteStructures, mandatory: true, readOnly: true });
                specInfo.fields.push({ id: twcSrfItem.Fields.FEEDER_TYPE, label: 'Feeder Type', dataSource: twcUtils.getSrfItemTypeOpts(userInfo), mandatory: true })

            } else if (srfItem.stepType == twcSrfItem.StepType.GIE) {
                specInfo.fields.push({ id: twcSrfItem.Fields.CUSTOMER_REF, label: 'Customer Ref.', mandatory: true })

            }

            if (userInfo.isEmployee && srfItem.stepType != twcSrfItem.StepType.FEEDER) {
                specInfo.fields.push({ id: twcSrfItem.Fields.INVENTORY_FLAG, label: 'Equipment Flag' })
            }

            if (specInfo.fields.length > 0) { fieldGroup.controls.push(specInfo); }

            if (srfItem.stepType == twcSrfItem.StepType.TME) {

                var relatedEqPanel = { id: 'srf-related-eq', title: 'Related Equipment', hide: isNewRecord, fields: [] };
                fieldGroup.controls.push(relatedEqPanel);

                // @@NOTE: client request: Radix users added the TME in step 1, its ATME in step 2 and its Feeders in step 3, in Nexus the ATME / Feeders of a new TME are added here
                //         reminder shown for TME installs only (text and visibility set in the browser, ui/js/oTWC_spaceRequest.js: highlightRelatedEqButtons)
                relatedEqPanel.fields.push({ type: twcUI.CTRL_TYPE.PANEL, id: 'srf-related-eq-msg', styles: { color: 'var(--accent-fore-color)', padding: '7px' } })

                var relatedEqTableControl = {
                    id: `srf-related-eq-table`,
                    type: twcUI.CTRL_TYPE.TABLE,
                    label: 'related equipment (ATME / FEEDERS)',
                    columns: [
                        { id: 'toggle', title: '', nullText: '', noFilter: true, noSort: true, styles: { 'text-align': 'center' } },
                        { id: twcSrfItem.Fields.NAME, title: 'Eq. Id', nullText: '', prefix: twcEquipment.infoIconPrefix(twcSrfItem.Fields.EQUIPMENT_ID) },
                        { id: twcSrfItem.Fields.STEP_TYPE + '_name', title: 'Class', nullText: '' },
                        { id: twcSrfItem.Fields.ITEM_TYPE + '_name', title: 'Type', nullText: '' },
                        { id: twcSrfItem.Fields.DESCRIPTION, title: 'Description', nullText: '', wrap: true },
                        { id: twcSrfItem.Fields.MAKE, title: 'Make', nullText: '' },
                        { id: twcSrfItem.Fields.MODEL, title: 'Model', nullText: '' },
                        { id: twcSrfItem.Fields.HEIGHT_ON_TOWER, title: 'Height on Tower', nullText: '' },
                        { id: twcSrfItem.Fields.FEEDER_TYPE + '_name', title: 'Feeder Type', nullText: '' },

                    ],
                    dataSource: getSrfAdditionalEquipment(srf, srfItem, userInfo),
                    showToolbar: true,
                    showEditDelete: true,
                    newToolBarButton: `
                        <div class="twc-table-toolbar-button" data-eq-class="${twcSrfItem.StepType.ATME}">
                            <div style="vertical-align: bottom; padding-bottom: 1px;">
                                ${twcIcons.get('addNew', 16)}
                            </div>
                            <div>
                                ADD ATME
                            </div>
                        </div>
                        <div class="twc-table-toolbar-button" data-eq-class="${twcSrfItem.StepType.FEEDER}">
                            <div style="vertical-align: bottom; padding-bottom: 1px;">
                                ${twcIcons.get('addNew', 16)}
                            </div>
                            <div>
                                ADD FEEDER
                            </div>
                        </div>
                    `
                }
                relatedEqPanel.fields.push(relatedEqTableControl);



            }

            return fieldGroup;
        }

        function getSrfAdditionalEquipment(srf, srfItem, userInfo) {
            return srfItem.relatedItems || [];
        }


        function getStepTableUIControl(userInfo, srf, stepType, dataSource, readOnly) {

            var fields = {};
            var noSort = undefined;
            // @@NOTE: TME / ATME / FEEDER tables show parent / child rows (view and edit mode), see oTWC_srfUI.js: flattenSrfItems
            if (stepType != twcSrf.StepType.GIE) {
                noSort = true;
                fields['expand'] = { title: '', noExport: true, nullText: '', noFilter: true, noSort: true, styles: { width: '30px', 'text-align': 'center', padding: '0px' } };
            }

            fields[twcSrfItem.Fields.REQUEST_TYPE] = { title: 'Request Type', styles: { width: '150px' } };
            // @@NOTE: (i) icon => equipment details dialog (only once the SRF item has an equipment)
            fields[twcSrfItem.Fields.EQUIPMENT_ID] = { title: 'Equipment', nullText: '', styles: { width: '200px' }, prefix: twcEquipment.infoIconPrefix(twcSrfItem.Fields.EQUIPMENT_ID) };
            if (stepType == twcSrfItem.StepType.ATME || stepType == twcSrfItem.StepType.FEEDER) {
                fields[twcSrfItem.Fields.TME_ID] = { title: 'TME', nullText: '', styles: { width: '200px' } };
            }
            fields[twcSrfItem.Fields.ITEM_TYPE] = { title: 'Type', nullText: '', styles: { width: '150px' } };
            fields[twcSrfItem.Fields.DESCRIPTION] = { title: 'Description', wrap: true };

            if (stepType == twcSrfItem.StepType.FEEDER) {
                fields[twcSrfItem.Fields.FEEDER_TYPE] = 'Feeder Type';
                //fields[twcSrfItem.Fields.DESCRIPTION] = 'Description';
            } else {
                fields[twcSrfItem.Fields.MAKE] = 'Make';
                fields[twcSrfItem.Fields.MODEL] = 'Model';
                //fields[twcSrfItem.Fields.DESCRIPTION] = 'Description';
                if (stepType == twcSrfItem.StepType.TME || stepType == twcSrfItem.StepType.ATME) { fields[twcSrfItem.Fields.HEIGHT_ON_TOWER] = 'Height on Tower'; }
                // @@NOTE: location columns: 'Modified Antenna Location' (list) on the TME table (also shown for the ATME child rows), 'GIE Location' (free text) on the GIE table
                if (stepType == twcSrfItem.StepType.TME) { fields[twcSrfItem.Fields.MODIFIED_ANTENNA_LOCATION] = { title: 'Modified<br />Antenna<br />Location', styles: { width: '120px' } }; }
                if (stepType == twcSrfItem.StepType.GIE) { fields[twcSrfItem.Fields.GIE_LOCATION] = { title: 'GIE Location', wrap: true }; }
                // @@NOTE: Length / Width / Depth shown as a single 'L/W/D' column (formatValue below), width / depth are still selected but hidden
                fields[twcSrfItem.Fields.LENGTH_MM] = { title: 'L/W/D', styles: { 'text-align': 'center' } };
                fields[twcSrfItem.Fields.WIDTH_MM] = { hide: true };
                fields[twcSrfItem.Fields.DEPTH_MM] = { hide: true };
                if (stepType == twcSrfItem.StepType.TME || stepType == twcSrfItem.StepType.ATME) { fields[twcSrfItem.Fields.WEIGHT_KG] = 'Weight (kg)'; }

                if (userInfo.isEmployee) {
                    fields[twcSrfItem.Fields.INVENTORY_FLAG] = { title: 'Flag', styles: { width: '75px' } };
                }

            }

            if (readOnly && userInfo.isEmployee) {
                fields['create_lib_item'] = { title: '', nullText: '', noFilter: true, noSort: true, styles: { width: '30px', 'text-align': 'center', padding: '0px' } };
            }

            for (var k in fields) {
                if (k == 'expand' || k == 'create_lib_item') { continue; }
                if (fields[k].constructor.name == 'String') {
                    fields[k] = { title: fields[k] }
                }
                fields[k].nullText = '-';
                // fields[k].noSort = noSort;
                fields[k].noSort = true;
            }


            var label = ''; var eqClassName = '';
            if (stepType == twcSrfItem.StepType.TME) {
                eqClassName = 'TME';
                label = 'Request Tower Mounted Equipment (TME) Installation / Removal';
            } else if (stepType == twcSrfItem.StepType.ATME) {
                eqClassName = 'ATME';
                label = 'Request Additional Tower Mounted Equipment (ATME) Installation / Removal';
            } else if (stepType == twcSrfItem.StepType.GIE) {
                eqClassName = 'GIE';
                label = 'Request Ground/Indoor Equipment (GIE) Installation / Removal';
            } else if (stepType == twcSrfItem.StepType.FEEDER) {
                eqClassName = 'FEEDER';
                label = 'Request Feeders Installation / Removal';
            } else {
                throw new Error(`Invalid SRF Item Step Type: ${stepType}`);
            }

            var items = null;
            if (dataSource) {
                items = dataSource;

            } else {
                items = twcSrfItem.select(
                    {
                        fields: fields,
                        where: {
                            [twcSrfItem.Fields.SRF]: srf.id || 0,
                            [twcSrfItem.Fields.STEP_TYPE]: stepType,
                        },
                        useNames: true
                    }
                );
            }

            // @@NOTE: function formatValue for each table column is replicated on the UI (FileCabinet\SuiteScripts\OSSMTWC\ui\js\oTWC_spaceRequest.js)
            //         any change here needs to be reflected there
            for (var k in fields) {
                if (k == 'expand') { continue; }
                var col = fields[k];
                col.formatValue = (value, formattedValue, data, column) => {
                    // @@NOTE: single L/W/D column (built from the length / width / depth fields), same swap display as the other columns
                    if (column.id == twcSrfItem.Fields.LENGTH_MM) {
                        const lwd = (d) => { return twcUtils.formatLWD(d[twcSrfItem.Fields.LENGTH_MM], d[twcSrfItem.Fields.WIDTH_MM], d[twcSrfItem.Fields.DEPTH_MM]); };
                        var lwdValue = lwd(data);
                        if (data.swappedItem && lwd(data.swappedItem) != lwdValue) {
                            return `
                                <div style="text-decoration: line-through; color: var(--label-color);">${lwd(data.swappedItem) || '&nbsp;'}</div>
                                <div style="font-weight: bold; color: var(--accent-fore-color);">${lwdValue || '-'}</div>
                            `
                        }
                        if (data.swapItem && lwd(data.swapItem) != lwdValue) {
                            return `
                                <div style="text-decoration: line-through; color: var(--label-color);">${lwdValue || '-'}</div>
                                <div style="font-weight: bold; color: var(--accent-fore-color);">${lwd(data.swapItem) || '&nbsp;'}</div>
                            `
                        }
                        return lwdValue || '-';
                    }
                    // @@NOTE: TME table: feeder rows (related items) show the feeder type under the 'Description' column
                    if (stepType == twcSrfItem.StepType.TME && column.id == twcSrfItem.Fields.DESCRIPTION && data[twcSrfItem.Fields.STEP_TYPE] == twcSrfItem.StepType.FEEDER) {
                        const feederType = (d) => { return d[twcSrfItem.Fields.FEEDER_TYPE + '_name'] || ''; };
                        var feederTypeValue = feederType(data);
                        if (data.swappedItem && feederType(data.swappedItem) != feederTypeValue) {
                            return `
                                <div style="text-decoration: line-through; color: var(--label-color);">${feederType(data.swappedItem) || '&nbsp;'}</div>
                                <div style="font-weight: bold; color: var(--accent-fore-color);">${feederTypeValue || '-'}</div>
                            `
                        }
                        if (data.swapItem && feederType(data.swapItem) != feederTypeValue) {
                            return `
                                <div style="text-decoration: line-through; color: var(--label-color);">${feederTypeValue || '-'}</div>
                                <div style="font-weight: bold; color: var(--accent-fore-color);">${feederType(data.swapItem) || '&nbsp;'}</div>
                            `
                        }
                        return feederTypeValue || '-';
                    }
                    if (data.swappedItem && data.swappedItem[column.id] != value) {
                        return `
                            <div style="text-decoration: line-through; color: var(--label-color);">${data.swappedItem[column.id] || '&nbsp;'}</div>
                            <div style="font-weight: bold; color: var(--accent-fore-color);">${formattedValue}</div>
                        `
                    }
                    // @@NOTE: edit mode TME related items (child rows): the old values are on the item, the new ones on 'swapItem'
                    if (data.swapItem && data.swapItem[column.id] != value) {
                        return `
                            <div style="text-decoration: line-through; color: var(--label-color);">${formattedValue}</div>
                            <div style="font-weight: bold; color: var(--accent-fore-color);">${data.swapItem[column.id + '_name'] || data.swapItem[column.id] || '&nbsp;'}</div>
                        `
                    }
                    return formattedValue;
                }
            }
            
            return {
                id: `${twcSrfItem.Type}_${stepType}`, recordType: twcSrfItem.Type, label: label,
                fields: fields,
                dataSource: items,
                FieldsInfo: twcSrfItem.FieldsInfo,
                newToolBarButton: `
                    <div class="twc-table-toolbar-button" data-eq-class="${twcSrfItem.StepType.ATME}">
                        <div style="vertical-align: bottom; padding-bottom: 1px;">
                            ${twcIcons.get('addNew', 16)}
                        </div>
                        <div>
                            ADD ${eqClassName}
                        </div>
                    </div>`
            }

        }



        function getFileTableUIControl(userInfo, srf) {
            var fields = {
                [twcFile.Fields.NAME]: {
                    title: 'Name',
                    link: {
                        url: 'onclick="twc.page.previewFile({ twcFile: ${id}} )"',
                        valueField: 'id',
                        target: '_self'
                    }
                },
                [twcFile.Fields.R_TYPE + '_name']: 'Type',
            };

            if (userInfo.isEmployee) {
                fields[twcFile.Fields.STATUS + '_name'] = 'Status';
                fields[twcFile.Fields.REVISION] = { title: 'Revision', nullText: '' };
            }

            fields[twcFile.Fields.DESCRIPTION] = { title: 'Description', nullText: '', wrap: true };
            fields[twcFile.Fields.UPLOADED_BY + '_name'] = { title: 'Upload by', nullText: '', type: 'text', styles: { width: '160px' } };
            fields[twcFile.Fields.CREATED] = { title: 'Upload Date', nullText: '', type: 'datetime', styles: { width: '160px', 'text-align': 'center' } };

            var files = twcFile.select({
                where: {
                    [twcFile.Fields.RECORD_TYPE]: twcSrf.Type,
                    [twcFile.Fields.RECORD_ID]: srf.id || 0,
                },
                orderBy: { [twcFile.Fields.CREATED]: 'desc' },
                useNames: true
            })
            // @@NOTE: client request (NEXUS permissions): SRF files are never deleted from NEXUS, they are set to Superseded instead and no longer listed
            files = files.filter(f => { return parseInt(f[twcFile.Fields.STATUS]) != twcUtils.FileStatus.Superseded; });

            srf.files = files;

            return {
                id: `${twcFile.Type}`,
                label: 'Drawings/GAD & Documents',
                fields: fields,
                dataSource: files,
                // @@NOTE: no delete icon, 'supersede' row action instead (ui/js/oTWC_spaceRequest.js: supersedeSRFFile, saved with the SRF: files_superseded)
                showEditDelete: { noDelete: true, extraActions: [{ action: 'supersede', icon: 'squareX', color: 'darkorange', title: 'Mark Superseded' }] }
            }

        }




        return {
            RecordType: twcSrfItem.Type,
            StepType: twcSrfItem.StepType,
            getStepTableUIControl: getStepTableUIControl,
            getFileTableUIControl: getFileTableUIControl,

            getUIFields: getUIFields

        }
    });


