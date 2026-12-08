/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
// @@NOTE: Radix data migration: Nexus (external) users import handler
//         step 'users': per row (one profile)
//           - validates: profile found by 'RADIX ID' (= profile Radix entry number custrecord_twc_prof_radix_entry_num), profile name = 'RADIX PROFILE NAME',
//             profile email (when not empty) = 'Profile mail address'; 'NEXUS Profile Internal ID' (when not empty) <> profile internal id is a warning
//           - finds (by email) or creates the contact of the profile company customer (custrecordtwc_entity)
//           - customer access (customer 'contactroles' sublist): role 'TWC Customer Center'; 'Access' (giveaccess) off for a new contact,
//             left as is for an existing one
//           - profile: username = contact, Nexus role = 'USER ROLE' (customrecord_twc_role), email = 'Profile mail address' when empty
//         a profile that already has a username is skipped (or an error if it is not the contact found)
//         no roll-back (delete mode does nothing): contacts have no import run field, profile changes are updates
define(['N/record', '../data/oTWC_profile.js', '../data/oTWC_company.js', './oTWC_dm_config.js', './oTWC_dm_csv.js', './oTWC_dm_lookups.js'],
    (record, twcProfile, twcCompany, dmConfig, dmCsv, dmLookups) => {

        const PF = twcProfile.Fields;
        const CF = twcCompany.Fields;
        const Result = dmConfig.Result;
        const Mode = dmConfig.Mode;
        const DRY_RUN_ID = '(dry run)';

        // @@NOTE: source columns (the other columns of the extract are Radix login data and are ignored)
        const COL = {
            PROFILE_NAME: 'RADIX PROFILE NAME',
            USER_ROLE: 'USER ROLE',
            COMPANY: 'COMPANY',
            COMPANY_ENTITY: 'NEXUS Company Entity',
            PROFILE_ID: 'NEXUS Profile Internal ID',
            RADIX_ID: 'RADIX ID',
            EMAIL: 'Profile mail address'
        }

        const REQUIRED_COLUMNS = [COL.PROFILE_NAME, COL.USER_ROLE, COL.RADIX_ID, COL.EMAIL];

        // @@NOTE: NetSuite role given to the contact on the customer access (looked up by name)
        const CUSTOMER_CENTER_ROLE = 'TWC Customer Center';

        const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        // @@NOTE: the profile is located by its Radix entry number ('RADIX ID'), not by 'NEXUS Profile Internal ID'
        function profileId(row) { return dmCsv.text(row[COL.RADIX_ID]); }

        function message(notes, warnings) {
            return notes.concat(warnings.map(w => { return `WARNING: ${w}`; })).join('; ');
        }

        // @@NOTE: 'Ciaran Mc Dermott' => first name 'Ciaran Mc', last name 'Dermott'; a single word is the last name
        function splitName(name) {
            var parts = name.trim().split(/\s+/);
            var last = parts.pop();
            return { first: parts.join(' '), last: last };
        }

        // @@NOTE: lookup maps, loaded once per execution by the step prepare
        function lookups(ctx) {
            if (ctx.cache.nexusUser) { return ctx.cache.nexusUser; }

            var roles = dmLookups.runAll(`select id, name from role where name = ?`, [CUSTOMER_CENTER_ROLE]);
            if (roles.length != 1) { throw new Error(`NetSuite role '${CUSTOMER_CENTER_ROLE}': ${roles.length} roles found (must be exactly 1)`); }

            var L = {
                customerCenterRole: roles[0].id,
                nexusRole: dmLookups.byName('Nexus role', 'customrecord_twc_role'),
                // @@NOTE: profiles by Radix entry number (the 'RADIX ID' column)
                profile: new dmLookups.LookupMap('profile', dmLookups.runAll(`
                    select  id, name, ${PF.RADIX_PROFILE_TABLE_ENTRY_NUMBER} as radixnum, ${PF.COMPANY} as company, ${PF.E_MAIL} as email, ${PF.USERNAME} as username
                    from    ${twcProfile.Type}
                    where   ${PF.RADIX_PROFILE_TABLE_ENTRY_NUMBER} is not null
                `), 'radixnum'),
                // @@NOTE: companies with their NetSuite entity and customer (null when the entity is not a customer)
                company: new dmLookups.LookupMap('company', dmLookups.runAll(`
                    select  c.id, c.name, c.${CF.ENTITY} as entity, e.entityid as entitycode, cu.id as customer
                    from    ${twcCompany.Type} c
                    left join entity e on e.id = c.${CF.ENTITY}
                    left join customer cu on cu.id = c.${CF.ENTITY}
                `), 'id'),
                // @@NOTE: contacts by email (lower case), with their primary company
                contact: new dmLookups.LookupMap('contact', dmLookups.runAll(`
                    select  id, entityid as name, LOWER(email) as email, company, isinactive
                    from    contact
                    where   email is not null
                `), 'email')
            };
            ctx.cache.nexusUser = L;
            return L;
        }

        // ---------------------------------------------------------------------------------------------
        // contact + customer access
        // ---------------------------------------------------------------------------------------------
        function createContact(name, email, customerId) {
            var n = splitName(name);
            // @@NOTE: dynamic so the company sources the subsidiary
            var rec = record.create({ type: record.Type.CONTACT, isDynamic: true });
            rec.setValue({ fieldId: 'company', value: customerId });
            rec.setValue({ fieldId: 'entityid', value: name });
            if (n.first) { rec.setValue({ fieldId: 'firstname', value: n.first }); }
            rec.setValue({ fieldId: 'lastname', value: n.last });
            rec.setValue({ fieldId: 'email', value: email });
            return rec.save({ enableSourcing: true, ignoreMandatoryFields: true });
        }

        // @@NOTE: the customer access tab lists the contacts of the customer (sublist 'contactroles'): sets the role, and Access off for a new contact
        function setCustomerAccess(customerId, contactId, roleId, isNew) {
            var cus = record.load({ type: record.Type.CUSTOMER, id: customerId, isDynamic: true });
            var line = cus.findSublistLineWithValue({ sublistId: 'contactroles', fieldId: 'contact', value: contactId });
            if (line >= 0) {
                cus.selectLine({ sublistId: 'contactroles', line: line });
            } else {
                cus.selectNewLine({ sublistId: 'contactroles' });
                cus.setCurrentSublistValue({ sublistId: 'contactroles', fieldId: 'contact', value: contactId });
            }
            cus.setCurrentSublistValue({ sublistId: 'contactroles', fieldId: 'role', value: roleId });
            if (isNew) { cus.setCurrentSublistValue({ sublistId: 'contactroles', fieldId: 'giveaccess', value: false }); }
            cus.commitLine({ sublistId: 'contactroles' });
            cus.save({ enableSourcing: false, ignoreMandatoryFields: true });
        }

        // ---------------------------------------------------------------------------------------------
        // step 'users'
        // ---------------------------------------------------------------------------------------------
        function processUser(row, ctx) {
            var L = lookups(ctx);
            var pid = dmCsv.required(profileId(row), COL.RADIX_ID);
            var t = (col) => { return dmCsv.text(row[col]); };
            var get = dmCsv.collector();
            var notes = [];
            var warnings = [];

            // @@NOTE: validations
            var profile = get(() => { return L.profile.resolveRow(pid, COL.RADIX_ID); });
            var csvName = t(COL.PROFILE_NAME);
            var email = t(COL.EMAIL);
            get(() => {
                dmCsv.required(email, COL.EMAIL);
                if (!EMAIL_RE.test(email)) { throw new dmCsv.RowError(`${COL.EMAIL}: '${email}' is not a valid email address`); }
            });
            if (profile) {
                get(() => {
                    if (dmCsv.key(profile.name) != dmCsv.key(dmCsv.required(csvName, COL.PROFILE_NAME))) {
                        throw new dmCsv.RowError(`${COL.PROFILE_NAME}: '${csvName}' does not match the profile name '${profile.name}'`);
                    }
                });
                if (profile.email && email && dmCsv.key(profile.email) != dmCsv.key(email)) {
                    get(() => { throw new dmCsv.RowError(`${COL.EMAIL}: '${email}' does not match the profile email '${profile.email}'`); });
                }
                var csvProfileId = t(COL.PROFILE_ID);
                if (csvProfileId && csvProfileId != String(profile.id)) {
                    warnings.push(`${COL.PROFILE_ID} '${csvProfileId}' is not the internal id of the profile found by ${COL.RADIX_ID} (${profile.id})`);
                }
            }
            var nexusRole = get(() => { return L.nexusRole.resolve(dmCsv.required(t(COL.USER_ROLE), COL.USER_ROLE), COL.USER_ROLE); });

            // @@NOTE: the NetSuite customer of the profile company
            var company = null;
            if (profile) {
                company = get(() => {
                    if (!profile.company) { throw new dmCsv.RowError(`${COL.RADIX_ID}: profile ${profile.id} (Radix entry ${pid}) has no company`); }
                    var c = L.company.resolveRow(profile.company, COL.RADIX_ID);
                    if (!c.entity) { throw new dmCsv.RowError(`company '${c.name}' has no NetSuite entity`); }
                    if (!c.customer) { throw new dmCsv.RowError(`company '${c.name}': NetSuite entity ${c.entitycode || c.entity} is not a customer`); }
                    return c;
                });
                var csvEntity = t(COL.COMPANY_ENTITY);
                if (company && csvEntity && dmCsv.key(csvEntity) != dmCsv.key(company.entitycode)) {
                    warnings.push(`${COL.COMPANY_ENTITY} '${csvEntity}' is not the profile company entity '${company.entitycode}' (${company.name}): the profile company is used`);
                }
            }

            // @@NOTE: existing contact by email: must be a contact of the profile company customer
            var contact = null;
            if (company && email) {
                contact = get(() => {
                    var matches = L.contact.find(email);
                    if (matches.length == 0) { return null; }
                    var mine = matches.filter(c => { return String(c.company) == String(company.customer); });
                    if (mine.length > 1) { throw new dmCsv.RowError(`${COL.EMAIL}: ${mine.length} contacts of '${company.name}' with email '${email}' (ids: ${mine.map(c => { return c.id; }).join(', ')})`); }
                    if (mine.length == 0) { throw new dmCsv.RowError(`${COL.EMAIL}: '${email}' is used by contact(s) of another company (ids: ${matches.map(c => { return c.id; }).join(', ')})`); }
                    if (mine[0].isinactive == 'T') { warnings.push(`contact ${mine[0].id} is inactive`); }
                    return mine[0];
                });
            }

            if (get.errors.length > 0) { throw new dmCsv.RowError(get.errors.join('; ')); }

            // @@NOTE: profile already linked to a user: skipped when it is the contact found (re-run), otherwise an error
            if (profile.username) {
                if (contact && String(contact.id) == String(profile.username)) {
                    return { result: Result.SKIPPED_DUPLICATE, radixId: pid, nsRecordType: twcProfile.Type, nsId: profile.id, message: `profile already linked to contact ${contact.id}` };
                }
                throw new dmCsv.RowError(`${COL.RADIX_ID}: profile ${profile.id} (Radix entry ${pid}) is already linked to user ${profile.username}${contact ? ` (contact found by email: ${contact.id})` : ''}`);
            }

            var values = { [PF.NEXUS_ROLE]: nexusRole };
            if (!profile.email) { values[PF.E_MAIL] = email; notes.push(`profile email set to ${email}`); }

            if (ctx.dryRun) {
                notes.unshift(contact ? `existing contact ${contact.id} (${contact.name})` : `new contact for customer ${company.entitycode}`);
                // @@NOTE: registered so a 2nd row for the same profile / email is reported as in the import
                profile.username = contact ? contact.id : DRY_RUN_ID;
                if (!contact) { L.contact.add(email, { id: DRY_RUN_ID, name: csvName, email: email.toLowerCase(), company: company.customer }); }
                return { result: Result.VALID, radixId: pid, nsRecordType: twcProfile.Type, nsId: profile.id, message: message(notes, warnings) };
            }

            var isNew = !contact;
            var contactId = isNew ? createContact(csvName, email, company.customer) : contact.id;
            notes.unshift(isNew ? `contact ${contactId} created` : `existing contact ${contactId}`);
            if (isNew) { L.contact.add(email, { id: contactId, name: csvName, email: email.toLowerCase(), company: company.customer }); }

            setCustomerAccess(company.customer, contactId, L.customerCenterRole, isNew);
            notes.push(`role '${CUSTOMER_CENTER_ROLE}' on customer ${company.entitycode}${isNew ? ' (access off)' : ''}`);

            values[PF.USERNAME] = contactId;
            record.submitFields({ type: twcProfile.Type, id: profile.id, values: values, options: { enableSourcing: false, ignoreMandatoryFields: true } });
            profile.username = contactId;
            if (!profile.email) { profile.email = email; }

            return { result: Result.UPDATED, radixId: pid, nsRecordType: twcProfile.Type, nsId: profile.id, message: message(notes, warnings) };
        }

        return {
            type: 'NexusUser',
            label: 'Nexus Users',
            files: [
                { key: 'nexus_user', label: 'Nexus Users', required: true, requiredColumns: REQUIRED_COLUMNS }
            ],
            steps: [
                { key: 'users', file: 'nexus_user', modes: [Mode.IMPORT, Mode.DRYRUN], radixId: profileId, prepare: lookups, process: processUser }
            ],
            cleanup: []
        }
    });
