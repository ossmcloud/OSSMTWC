/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * @NModuleScope public
 */
define(['N/runtime', 'N/redirect', 'N/ui/serverWidget', 'N/ui/message', 'SuiteBundles/Bundle 548734/O/core.js', './data/oTWC_config.js', './data/oTWC_utils.js', './data/oTWC_site.js'],
    (runtime, redirect, serverWidget, message, core, twcConfig, twcUtils, twcSite) => {

        // @@IMPORTANT: lookup tables whose internal ids are hard-coded in the code (twcUtils / twcConfig / ..., @@HARDCODED @@GO-LIVE)
        //              there is NO user override (developer included): to add / change a value needed by a new release, untick 'Deployed' on the deployment
        //              of that record type (customdeploy_otwc_lkpro_*), make the change, tick it again, then add the internal id to the code
        //              the rules apply in any context (UI, CSV import, scripts, web services ...)
        //
        //              1) whole table locked (any record type deployed that is NOT in LOCKED_ENTRIES):
        //                 nobody can create, delete or deactivate an entry
        //                 power users (employee field custentity_twc_prj_power_user) can edit the other fields of an entry (name, sort index, colour ...)
        //
        //              2) only the entries used in the code locked (record types in LOCKED_ENTRIES: tables users add entries to):
        //                 the other entries are not restricted (create / edit / delete / deactivate as per the role permissions)
        //                 the locked entries cannot be deleted or deactivated, power users can change their name only
        //
        // @@NOTE: the record types this script is deployed on are listed in Objects/customscript_otwc_lookup_ro_ue.xml (one deployment per record type)

        // @@IMPORTANT: keep in step with the code: add here any new internal id of these tables used in the code
        const LOCKED_ENTRIES = {
            // data/oTWC_site.js: SITE_TYPE
            customrecord_twc_site_type: () => { return Object.values(twcSite.SiteType); },
            // @@HARDCODED @@GO-LIVE :: modules/oTWC_fsaSiteSyncEngine.js: TWC_STATUS_ACTIVE (site status 'Active')
            customrecord_twc_site_sts: () => { return [1]; },
            // data/oTWC_utils.js: SRF_DEFAULT_FILE_TYPE (SRF Attachment)
            customrecord_twc_file_type: () => { return [twcUtils.SrfDeafultFileType.id]; },
        }

        const FIELD_INACTIVE = 'isinactive';
        const FIELD_NAME = 'name';

        function isPowerUser() {
            // @@NOTE: isPowerUser looks up the employee record: it throws for customers / vendors (Customer Center) and for the system user
            try {
                var powerUser = twcConfig.isPowerUser();
                return powerUser === true || powerUser == 'T';
            } catch (error) {
                return false;
            }
        }

        function isChecked(value) {
            return value === true || value == 'T';
        }

        function isEntriesMode(recType) {
            return !!LOCKED_ENTRIES[recType];
        }

        function isLockedEntry(recType, id) {
            if (!id) { return false; }
            return LOCKED_ENTRIES[recType]().map(i => { return parseInt(i); }).indexOf(parseInt(id)) >= 0;
        }

        // the fields a power user cannot change on a locked entry: everything but the name (system fields are not editable anyway)
        function isProtectedField(fieldId) {
            return fieldId == FIELD_INACTIVE || fieldId == 'parent' || fieldId.startsWith('custrecord');
        }

        function valueKey(value) {
            if (value === null || value === undefined || value === '') { return ''; }
            if (Array.isArray(value)) { return value.map(v => { return `${v}`; }).sort().join(','); }
            if (value instanceof Date) { return `${value.getTime()}`; }
            if (value === true || value === false) { return value ? 'T' : 'F'; }
            return `${value}`;
        }

        function errorMessage(recType, action) {
            return `${recType}: this is a system lookup table, entries cannot be ${action}`;
        }
        function errorMessageEntry(recType, id, action) {
            return `${recType}: entry ${id} is used by the system, it cannot be ${action}`;
        }


        // warning banner on the locked entries (view / edit)
        function showLockedBanner(context, entriesMode) {
            var powerUser = isPowerUser();
            var text = entriesMode
                ? 'This entry is used by the system: it cannot be deleted or made inactive.' + (powerUser ? ' You can only change its name.' : ' Only power users can change its name.')
                : 'This is a system lookup table: its entries cannot be added, deleted or made inactive.' + (powerUser ? ' You can edit the other fields (name, sort index, colour ...).' : ' Only power users can edit its entries.');
            context.form.addPageInitMessage({
                type: message.Type.WARNING,
                title: entriesMode ? 'System Entry' : 'System Lookup Table',
                message: text,
                duration: 0
            });
        }

        // @@NOTE: buttons / actions of the edit form removed on the locked entries: Delete (blocked anyway in beforeSubmit) and the Save menu options
        //         Save As, Save & New, Save & Copy, Save & Next (only the plain Save is left)
        //         ids of the standard buttons: if one is still shown check the REMOVE-BUTTON log for its id
        const REMOVE_BUTTONS = ['delete', 'submitas', 'submitnew', 'submitcopy', 'submitnext'];
        function removeButtons(context) {
            REMOVE_BUTTONS.forEach(id => {
                try {
                    context.form.removeButton({ id: id });
                } catch (error) {
                    core.logDebug('REMOVE-BUTTON', `${id}: ${error.message}`);
                }
            });
        }


        function beforeLoad(context) {
            try {
                if (runtime.executionContext != runtime.ContextType.USER_INTERFACE) { return; }

                var type = context.type;
                var recType = context.newRecord.type;
                var entriesMode = isEntriesMode(recType);
                var locked = !entriesMode || isLockedEntry(recType, context.newRecord.id);

                if (type == context.UserEventType.CREATE || type == context.UserEventType.COPY) {
                    // @@NOTE: entries mode: new entries are allowed, a copy of a locked entry is a new (not locked) entry
                    if (entriesMode) { return; }
                    throw new Error('<span style="color: red; font-size: 24px;">this is a system lookup table, new entries cannot be added!</span>');
                }

                if (!locked) { return; }

                if (type == context.UserEventType.EDIT) {
                    if (!isPowerUser()) {
                        redirect.toRecord({
                            type: recType,
                            id: context.newRecord.id,
                            isEditMode: false,
                            parameters: { o: 'ro' }
                        });
                        return;
                    }
                    // @@NOTE: power users can edit the entry but not deactivate it (entries mode: only the name can be changed)
                    var lockFields = entriesMode ? context.newRecord.getFields().filter(f => { return isProtectedField(f); }) : [FIELD_INACTIVE];
                    lockFields.forEach(f => {
                        var field = context.form.getField({ id: f });
                        if (field) { field.updateDisplayType({ displayType: serverWidget.FieldDisplayType.DISABLED }); }
                    });
                }

                if (type == context.UserEventType.VIEW || type == context.UserEventType.EDIT) {
                    showLockedBanner(context, entriesMode);
                    removeButtons(context);
                }
            } catch (error) {
                core.logDebug('BEFORE-LOAD', error.message);
                if (context.type == context.UserEventType.CREATE || context.type == context.UserEventType.COPY) { throw error; }
            }
        }


        function beforeSubmit(context) {
            // @@IMPORTANT: no try / catch: the errors must stop the save

            var type = context.type;
            var rec = context.newRecord || context.oldRecord;
            var recType = rec.type;
            var entriesMode = isEntriesMode(recType);

            if (type == context.UserEventType.CREATE || type == context.UserEventType.COPY) {
                if (entriesMode) { return; }
                throw new Error(errorMessage(recType, 'added'));
            }

            var recId = context.oldRecord?.id || rec.id;
            if (entriesMode && !isLockedEntry(recType, recId)) { return; }

            if (type == context.UserEventType.DELETE) {
                throw new Error(entriesMode ? errorMessageEntry(recType, recId, 'deleted') : errorMessage(recType, 'deleted'));
            }

            if (type != context.UserEventType.EDIT && type != context.UserEventType.XEDIT) { return; }

            if (!isPowerUser()) {
                throw new Error(entriesMode ? errorMessageEntry(recType, recId, 'edited (only power users can change its name)') : `${recType}: this is a system lookup table, only power users can edit its entries`);
            }

            // @@NOTE: on xedit (inline edit, e.g.: the Inactive check box on the list) the new record only holds the changed fields
            //         and getFields() may not list them: the inactive flag is always checked (a field not submitted reads as empty = not inactive)
            var newFields = context.newRecord.getFields();

            var wasInactive = isChecked(context.oldRecord?.getValue({ fieldId: FIELD_INACTIVE }));
            var isInactive = isChecked(context.newRecord.getValue({ fieldId: FIELD_INACTIVE }));
            if (isInactive && !wasInactive) {
                throw new Error(entriesMode ? errorMessageEntry(recType, recId, 'deactivated') : errorMessage(recType, 'deactivated'));
            }

            if (!entriesMode) { return; }

            // entries mode: only the name can be changed
            var changed = newFields.filter(f => {
                if (f == FIELD_NAME || f == FIELD_INACTIVE || !isProtectedField(f)) { return false; }
                return valueKey(context.newRecord.getValue({ fieldId: f })) != valueKey(context.oldRecord?.getValue({ fieldId: f }));
            });
            if (changed.length > 0) {
                throw new Error(errorMessageEntry(recType, recId, `changed (only the name can be changed): ${changed.join(', ')}`));
            }
        }



        return {
            beforeLoad: beforeLoad,
            beforeSubmit: beforeSubmit
        }
    });
