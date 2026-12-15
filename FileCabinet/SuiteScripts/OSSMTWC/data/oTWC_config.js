/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['N/runtime', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', './oTWC_permissions.js', './oTWC_profileCompany.js'],
    (runtime, core, coreSQL, recu, permissions, twcProfileCompany) => {

        // @@GO-LIVE: @@IMPORTANT: set to false when deploying live
        const SB = true;    //@@SB-ONLY


        const CUSTOM_FIELDS = {
            EMP: {
                TWC_POWER_USER: 'custentity_twc_prj_power_user'
            },
            CASE: {
                TKT_RECORD: 'custevent_twc_trbl_tkt',
                // @@NOTE: Issue 209: the TT assessment is managed on the case and synced back to the ticket (oTWC_support_case_ue.js: updateAssessment)
                //         custom case fields, to be created in NetSuite (same types as the ticket fields)
                TKT_ASSIGNED_TO_COMPANY: 'custevent_twc_tkt_assigned_comp',     // List/Record: OSSMTWC Company (customrecord_twc_company)
                TKT_ASSIGNED_TO: 'custevent_twc_tkt_assigned_to',              // List/Record: OSSMTWC Profile (customrecord_twc_prof)
                TKT_WORKS_REQUIRED: 'custevent_twc_tkt_works_req',              // Long Text
            }
        }

        // @@HARDCODED: @@GO-LIVE :: these map to internal ids
        const TOWERCOM_ENTITY = SB ? 822 : 249;
        const TKT_CASE_PROFILE = 1;
        const TKT_CASE_STATUS = 1;
        // @@HARDCODED @@GO-LIVE :: Issue 209: initial assignee (employee) of the cases created for trouble tickets / FSA support case jobs (oTWC_trouble_tkt_ue.js, oTWC_fsaJob_ue.js)
        //                          null = not assigned
        // @@NOTE: Issue 209: client request: the cases are NOT assigned, the new (not assessed) tickets are on the TL dashboard instead
        //         (ui/modules/oTWC_dashBoardsUtils.js: KPI 28 'New TTs'). Was SB ? 112 : 724
        const TKT_CASE_ASSIGNEE = null;
        const NO_REPLY = SB ? 827 : 709;
        const SAF_AWAIT_PHOTOS_MAIL_TEMPLATE = SB ? 2 : 12;
        // @@GO-LIVE :: default 'Works Photos Req. Delay' (days after the last time block before a SAF goes to Awaiting Photos) when the SAF has none
        //              used by svc/oTWC_saf_sts_update_svc.js and ui/modules/oTWC_siteAccessUtils.js (approval: completion photos requested date)
        const SAF_PHOTO_REQ_DELAY_DEFAULT = SB ? 1 : 7;

        const FIELD_ENTITY_USER_PREF = 'custentity_twc_userpref';

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const CUSTOMER_FLAG = {
            Customer: 1,
            No: 2
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        const CONTRACTOR_FLAG = {
            Contractor: 1,
            SubContractor: 2,
            No: 3
        }

        // @@HARDCODED @@GO-LIVE :: these map to internal ids
        // @@IMPORTANT :: this is duplicated with twcUtils
        const COMPANY_ACCREDITATION_STATUS = {
            Inactive: 1,
            Accredited: 2,
            CertsExpired: 3,
            Pending: 4,
            // Approved: 5,
            ToBeRenewed: 6,
            No: SB ? 7 : 101
        }

        function isPowerUser(id) {
            return recu.lookUp('employee', id || core.env.user(), CUSTOM_FIELDS.EMP.TWC_POWER_USER);
        }

        function getNsTable(tableId) {
            if (tableId == -242 || tableId == 'bin') {
                return { pk: 'id', name: 'bin', nameField: 'binnumber', isInactive: '', alias: '' }
            } else if (tableId == -23 || tableId == 'case') {
                return { pk: 'id', name: 'case', nameField: 'casenumber', isInactive: '', alias: '' }
            } else if (tableId == -2 || tableId == 'customer') {
                return { pk: 'id', name: 'customer', nameField: 'companyname', isInactive: '', alias: 'cust' }
            } else if (tableId == -3 || tableId == 'vendor') {
                return { pk: 'id', name: 'vendor', nameField: 'companyname', isInactive: '', alias: 'vend' }
            } else if (tableId == -4 || tableId == 'employee') {
                return { pk: 'id', name: 'employee', nameField: 'entityid', isInactive: '', alias: 'emp' }
            } else if (tableId == -7 || tableId == 'job' || tableId == 'project') {
                return { pk: 'id', name: 'job', nameField: 'entityid', isInactive: '', alias: 'prj' }
            } else if (tableId == -3 || tableId == 'vendor') {
                return { pk: 'id', name: 'vendor', nameField: 'entityid', isInactive: '', alias: 'vend' }
            } else if (tableId == -6 || tableId == 'contact') {
                return { pk: 'id', name: 'contact', nameField: 'firstname', isInactive: '', alias: '' }
            } else if (tableId == -112 || tableId == 'account') {
                return { pk: 'id', name: 'account', nameField: 'fullname', isInactive: '', alias: '' }
            } else if (tableId == -10 || tableId == 'item') {
                return { pk: 'id', name: 'item', nameField: 'itemid', isInactive: '', alias: 'itm' }
            } else if (tableId == -101 || tableId == 'classification') {
                return { pk: 'id', name: 'classification', nameField: 'name', isInactive: '', alias: '' }
            } else if (tableId == -102 || tableId == 'department') {
                return { pk: 'id', name: 'department', nameField: 'name', isInactive: '', alias: '' }
            } else if (tableId == -104 || tableId == 'entitystatus') {
                return { pk: 'key', name: 'entitystatus', nameField: 'name', isInactive: 'inactive', alias: '' }
            } else if (tableId == -103 || tableId == 'location') {
                return { pk: 'id', name: 'location', nameField: 'name', isInactive: '', alias: '' }
            } else if (tableId == -117 || tableId == 'subsidiary') {
                return { pk: 'id', name: 'subsidiary', nameField: 'name', isInactive: '', alias: '' }
            } else if (tableId == -110 || tableId == 'vendorcategory') {
                return { pk: 'id', name: 'vendorcategory', nameField: 'name', isInactive: '', alias: '' }
            } else if (tableId == -105 || tableId == 'accountingperiod') {
                return { pk: 'id', name: 'accountingperiod', nameField: 'periodname', isInactive: '', alias: '' }
            } else if (tableId == -122 || tableId == 'currency') {
                return { pk: 'id', name: 'currency', nameField: 'symbol', isInactive: '', alias: '' }
            } else if (tableId == -30 || tableId == 'transaction') {
                return { pk: 'id', name: 'transaction', nameField: 'tranid', isInactive: false, alias: '' }
            } else if (tableId == -195 || tableId == 'state') {
                return { pk: 'id', name: 'state', nameField: 'fullname', isInactive: false, alias: '' }
            } else {
                return null;
            }
        }


        function getCustomTableFields(recordType) {
            var customFields = [];

            var whereClause = '';
            if (Array.isArray(recordType)) {
                whereClause = `c.scriptid in (${recordType.map(rt => { return `UPPER('${rt}')`; }).join(',')})`;
            } else {
                whereClause = `c.scriptid = UPPER('${recordType}')`;
            }

            coreSQL.each(`
                select      cf.fieldvaluetype as field_type, LOWER(cf.scriptid) as field_id, cf.name as field_label, 
                            NVL(NVL(lower(l.scriptid), lower(cl.scriptid)), cf.fieldvaluetyperecord) as field_foreign_table, c.includename as include_name, LOWER(c.scriptid) as table_name
                from        customfield cf
                join        customrecordtype c on c.internalid = cf.recordtype
                left join   customrecordtype l on l.internalid = cf.fieldvaluetyperecord
                left join   customlist cl on cl.internalid = cf.fieldvaluetyperecord
                where       ${whereClause}
                and         cf.isstored = 'T'
                order by id
            `, cf => {
                var nsTableId = parseInt(cf.field_foreign_table);
                if (!isNaN(nsTableId)) {
                    // @@NOTE: this is a standard NS table
                    var nsTable = getNsTable(nsTableId);
                    if (nsTable) {
                        cf.field_foreign_table = nsTable.name;
                        cf.ns_table = nsTable;
                    } else {
                        cf.field_foreign_table = null;
                    }
                }
                customFields.push(cf);
            });

            if (!Array.isArray(recordType)) {
                // @@NOTE: if we have an array of recordType then it means we want to get fields for multiple tables
                //         in which case we cannot add the 'name' field just once
                // @@REVIEW: we could probably loop the recordType array and add a 'name' field for all the record types
                if (customFields.length == 0 || customFields[0].include_name == 'T') {
                    customFields.push({
                        field_type: 'Free-Form Text',
                        field_id: 'name',
                        field_label: 'name',
                        field_foreign_table: null,
                        include_name: 'T',
                        table_name: recordType
                    })
                }

                customFields.push({
                    field_type: 'Date/Time',
                    field_id: 'created',
                    field_label: 'created',
                    field_foreign_table: null,
                    table_name: recordType
                })
            }

            return customFields;
        }



        // @@NOTE: finds the profile of the logged in user for the given company
        //         entityId: the logged in entity (core.env.user()), on a Customer Center contact login this is the company the contact chose at login
        //         email: the logged in user email (runtime.getCurrentUser().email), on a contact login this is the contact email
        //         the profile username is either the entity itself or the contact (found by email)
        //         linked = 'T' if the profile home company is companyId or the profile is linked to companyId (customrecord_twc_profilec)
        //         profiles linked to the company come first, so if linked = 'F' then the user has no profile for this company
        function getLoginProfile(entityId, email, companyId) {
            return coreSQL.first({
                query: `
                    select  p.id, p.name, p.custrecord_twc_prof_phone as phone, p.custrecord_twc_prof_co_desig_cont as designated_contact,
                            p.custrecord_twc_prof_username as username, e.email, e.entitytitle as user_name, NVL(e.mobilephone, e.phone) as user_phone,
                            case when p.custrecord_twc_prof_company = ? or pc.id is not null then 'T' else 'F' end as linked
                    from    customrecord_twc_prof p
                    join    entity e on e.id = p.custrecord_twc_prof_username
                    left join ${twcProfileCompany.Type} pc on pc.${twcProfileCompany.Fields.PROFILE} = p.id and pc.${twcProfileCompany.Fields.COMPANY} = ? and pc.isinactive = 'F'
                    where   p.isinactive = 'F'
                    and     (p.custrecord_twc_prof_username = ? or LOWER(e.email) = LOWER(?))
                    order by (case when p.custrecord_twc_prof_company = ? or pc.id is not null then 0 else 1 end), (case when p.custrecord_twc_prof_username = ? then 0 else 1 end), p.id
                `,
                params: [companyId || 0, companyId || 0, entityId, email || '-', companyId || 0, entityId]
            });
        }

        function getUserInfo(context) {

            var userInfo = coreSQL.first({
                query: `
                    select  e.id, e.type, e.email, e.entitytitle as name, NVL(e.mobilephone, e.phone) as phone, emp.custentity_twc_prj_power_user as power_user, emp.custentity_twc_can_execute_pack as can_execute_pack,
                            emp.custentity_twc_saf_photo_approver as saf_photo_approver
                    from    entity e
                    left join employee emp on emp.id = e.id
                    where   e.id = ?
                `,
                params: [core.env.user()]
            })

            userInfo.powerUser = userInfo.power_user == 'T';
            userInfo.canExecutePack = userInfo.can_execute_pack == 'T';
            // @@NOTE: employee checkbox 'Can Approve SAF Photo Reviews', approves the completion photos reviews before they are issued to the SAF submitter
            userInfo.canApproveSafReview = userInfo.saf_photo_approver == 'T';
            delete userInfo.power_user;
            delete userInfo.can_execute_pack;
            delete userInfo.saf_photo_approver;

            userInfo.recordId = userInfo.id;

            userInfo.companyProfile = coreSQL.first(`
                select  id, name,
                        case when custrecord_twc_con_flag in (${CONTRACTOR_FLAG.Contractor}, ${CONTRACTOR_FLAG.SubContractor}) then 'T' else 'F' end  as is_vendor, 
                        case custrecord_twc_cus_flag when ${CUSTOMER_FLAG.Customer} then 'T' else 'F' end  as is_customer,
                        custrecord_twc_co_accred_status as accreditation_status, BUILTIN.DF(custrecord_twc_co_accred_status) as accreditation_status_name,
                from    customrecord_twc_company
                where   custrecordtwc_entity = ${(userInfo.type == 'Employee') ? TOWERCOM_ENTITY : userInfo.id}
            `)

            if (userInfo.type != 'Employee') {
                if (!userInfo.companyProfile) {
                    throw new Error(`Your user [${userInfo.id}] is not associated to any company profile, please contact TL administrator to set you up.`)
                }

                userInfo.companyProfile.isVendor = userInfo.companyProfile.is_vendor == 'T';
                userInfo.companyProfile.isCustomer = userInfo.companyProfile.is_customer == 'T';
                userInfo.companyProfile.isBoth = userInfo.companyProfile.isVendor && userInfo.companyProfile.isCustomer;
                userInfo.isBoth = userInfo.companyProfile.isBoth;

            }

            if (userInfo.companyProfile) {
                delete userInfo.companyProfile.is_vendor;
                delete userInfo.companyProfile.is_customer;
            }

            if (userInfo.type == 'Employee') {
                userInfo.isEmployee = true;
                userInfo.recordType = 'employee';


            } else if (userInfo.companyProfile?.isVendor) {
                userInfo.isVendor = true;
                userInfo.recordType = 'vendor';
            } else if (userInfo.companyProfile?.isCustomer) {
                userInfo.isCustomer = true;
                userInfo.recordType = 'customer';
            } else {
                throw new Error('Could not determine login type');
            }

            var profileInfo = null;
            if (userInfo.isEmployee) {
                profileInfo = coreSQL.first(`select id, custrecord_twc_prof_phone as phone, name, custrecord_twc_prof_co_desig_cont as designated_contact from customrecord_twc_prof where custrecord_twc_prof_username = ${userInfo.recordId}`);
            } else {
                // @@NOTE: a contact can be associated to multiple customers, on login (Customer Center) the contact chooses the company
                //         and core.env.user() (userInfo.id) is the chosen company entity, so userInfo.companyProfile is already the chosen company
                //         the profile is the one whose username is the logged in entity or the contact (matched by the runtime email)
                //         and it must be linked to the chosen company (home company or customrecord_twc_profilec)
                profileInfo = getLoginProfile(userInfo.id, runtime.getCurrentUser().email, userInfo.companyProfile.id);
                if (profileInfo && profileInfo.linked != 'T') {
                    throw new Error(`Your profile is not associated to company "${userInfo.companyProfile.name}", please contact TL administrator to set you up.`);
                }

                if (profileInfo && profileInfo.username != userInfo.id) {
                    // @@NOTE: the logged in user is not the main customer but a contact with access, we keep the contact details as well
                    userInfo.contact = { id: profileInfo.username, email: profileInfo.email, name: profileInfo.user_name, phone: profileInfo.user_phone };
                    userInfo.recordType = 'contact';
                    userInfo.recordId = userInfo.contact.id;
                }

                if (profileInfo) {
                    delete profileInfo.username;
                    delete profileInfo.email;
                    delete profileInfo.user_name;
                    delete profileInfo.user_phone;
                    delete profileInfo.linked;
                }
            }

            userInfo.profile = profileInfo?.id || null;
            userInfo.profileInfo = profileInfo;

            // @@NOTE: permissions are loaded once the profile is known: the TWC role on the profile (custrecord_twc_prof_role) overrides the one on the NetSuite role (oTWC_permissions.js: get)
            if (context) { userInfo.permission = permissions.get(context, userInfo.profile); }
            // @@NOTE: feature restrictions (e.g. customer only) depend on the user's company, see oTWC_permissions.js: applyRestrictions
            if (userInfo.permission) { permissions.applyRestrictions(userInfo.permission, userInfo); }

            var designatedContactList = coreSQL.run(`select id, name, custrecord_twc_comp_des_contact_sign as can_sign from customrecord_twc_comp_des_contact`);
            var designatedContacts = profileInfo?.designated_contact;
            if (designatedContacts) {
                designatedContacts = designatedContacts.split(',').map(i => { return parseInt(i.trim()) });
                designatedContacts = designatedContactList.filter(i => { return designatedContacts.indexOf(i.id) >= 0; })
            } else {
                designatedContacts = [];
            }
            if (userInfo.profileInfo) { userInfo.profileInfo.designatedContacts = designatedContacts; }

            if (!userInfo.isEmployee) {
                if (userInfo.profileInfo) { userInfo.canSign = userInfo.profileInfo.designatedContacts.find(i => { return i.can_sign; })?.can_sign == 'T'; }
            }

            if (!userInfo.profile) { throw new Error('Your user is not associated to any profile, please contact TL administrator to set you up.') }

            if (userInfo.isEmployee) {
                userInfo.canEnterSAF = true;
            } else {

                userInfo.canEnterSAF = (userInfo.companyProfile.accreditation_status == COMPANY_ACCREDITATION_STATUS.Accredited || userInfo.companyProfile.accreditation_status == COMPANY_ACCREDITATION_STATUS.ToBeRenewed);
            }

            return userInfo;
        }


        function getUserAllowedCustomers(userInfo, returnIdArray) {
            var allowedCustomers = 'all';
            if (userInfo.companyProfile?.isVendor) {
                allowedCustomers = coreSQL.run(`select custrecord_twc_acl_cust as cust from customrecord_twc_acl where isinactive='F' and custrecord_twc_acl_cont = ${userInfo.companyProfile.id}`);
                allowedCustomers.push({ cust: userInfo.companyProfile.id })
            } else if (userInfo.companyProfile?.isCustomer) {
                allowedCustomers = [];
                allowedCustomers.push({ cust: userInfo.companyProfile.id })
            }
            if (allowedCustomers != 'all' && returnIdArray) {
                var ids = [];
                core.array.each(allowedCustomers, c => { ids.push(c.cust); })
                return ids;
            }
            return allowedCustomers;
        }
        function isUserAllowedCustomers(userInfo, customer) {
            var allowedCustomers = getUserAllowedCustomers(userInfo);
            if (allowedCustomers == 'all') { return true; }
            if (allowedCustomers.find(c => { return c.cust == customer })) { return true; }
            return false;
        }

        // @@IMPORTANT: Agent Pass rules (profile field custrecord_twc_prof_agent_passes), used by Equipment, SRF and SAF visibility (getSrfAccessFilter / getSafAccessFilter)
        //              the SAF customer pick list still follows the company ACL (getUserAllowedCustomers / oTWC_utils.js: getCompanies)
        //              contractor profiles only see the customers on their agent passes that are also on their company ACL (customrecord_twc_acl)
        //              customer companies (incl. customer + contractor) always see their own company
        //              returns 'all' for employees, otherwise an array of customer (company) ids (can be empty)
        function getAgentPassCustomers(userInfo) {
            if (userInfo.isEmployee) { return 'all'; }
            var customers = [];
            if (userInfo.companyProfile?.isVendor) {
                var agentPasses = coreSQL.first(`select custrecord_twc_prof_agent_passes as agent_passes from customrecord_twc_prof where id = ${parseInt(userInfo.profile) || 0}`)?.agent_passes;
                agentPasses = parseIdList(agentPasses);
                // @@NOTE: a customer removed from the ACL but left on the agent passes field is not visible
                var aclList = coreSQL.run(`select custrecord_twc_acl_cust as cust from customrecord_twc_acl where isinactive = 'F' and custrecord_twc_acl_cont = ${parseInt(userInfo.companyProfile.id) || 0}`);
                customers = agentPasses.filter(ap => { return aclList.find(acl => { return acl.cust == ap; }); });
            }
            if (userInfo.companyProfile?.isCustomer) {
                var ownId = parseInt(userInfo.companyProfile.id);
                if (customers.indexOf(ownId) < 0) { customers.push(ownId); }
            }
            return customers;
        }

        function parseIdList(value) {
            if (!value) { return []; }
            return value.toString().split(',').map(i => { return parseInt(i.trim()); }).filter(i => { return i; });
        }

        // @@IMPORTANT: SRF visibility (SRF locator, site 'Existing SRFs' panel, SRF record page and SRF post actions)
        //                  employees:          all
        //                  customer company:   all the SRFs of their own company (incl. the ones raised by agent pass users of other companies)
        //                  contractor (agent): SRFs for a customer on their agent passes, raised by a profile of their own company
        //                                      that also holds an agent pass for that same customer
        //              returns a sql fragment starting with ' and ' ('' for employees), alias is the SRF table alias (optional)
        //              @@NOTE: field ids are literals (custrecord_twc_srf_cust / custrecord_twc_srf_sub_by), oTWC_srf.js is not loaded here to avoid a circular dependency
        function getSrfAccessFilter(userInfo, alias) {
            if (userInfo.isEmployee) { return ''; }
            var a = alias ? `${alias}.` : '';
            var companyId = parseInt(userInfo.companyProfile?.id) || 0;
            var conditions = [];

            if (userInfo.companyProfile?.isCustomer) {
                conditions.push(`${a}custrecord_twc_srf_cust = ${companyId}`);
            }

            conditions.push(...getAgentPassConditions(userInfo, `${a}custrecord_twc_srf_cust`, `${a}custrecord_twc_srf_sub_by`));

            // @@NOTE: nothing allowed => nothing shown
            if (conditions.length == 0) { return ' and 1 = 0 '; }
            return ` and (${conditions.join(' or ')}) `;
        }

        // @@NOTE: agent pass conditions (contractor users only, shared by the SRF / SAF access filters):
        //         one '(customer = X and raised by in (...))' per customer on the user's agent passes (getAgentPassCustomers, own company excluded),
        //         raised by = a profile of the user's company (home company or linked via customrecord_twc_profilec) that also holds an agent pass for that customer
        //         customerField / raisedByField: the sql column expressions (with the table alias)
        function getAgentPassConditions(userInfo, customerField, raisedByField) {
            var conditions = [];
            if (userInfo.isEmployee || !userInfo.companyProfile?.isVendor) { return conditions; }
            var companyId = parseInt(userInfo.companyProfile?.id) || 0;
            var passCustomers = getAgentPassCustomers(userInfo).filter(c => { return c != companyId; });
            if (passCustomers.length == 0) { return conditions; }

            var profiles = coreSQL.run(`
                select  p.id, p.custrecord_twc_prof_agent_passes as agent_passes
                from    customrecord_twc_prof p
                where   p.custrecord_twc_prof_company = ${companyId}
                or      p.id in (select pc.${twcProfileCompany.Fields.PROFILE} from ${twcProfileCompany.Type} pc where pc.${twcProfileCompany.Fields.COMPANY} = ${companyId} and pc.isinactive = 'F')
            `);
            core.array.each(profiles, p => { p.passes = parseIdList(p.agent_passes); });

            core.array.each(passCustomers, c => {
                var raisedBy = profiles.filter(p => { return p.passes.indexOf(c) >= 0; }).map(p => { return p.id; });
                if (raisedBy.length == 0) { return; }
                conditions.push(`(${customerField} = ${c} and ${raisedByField} in (${raisedBy.join(',')}))`);
            });
            return conditions;
        }

        // @@IMPORTANT: SAF visibility (SAF locator list, SAF calendar links / SAF numbers, SAF record page and SAF save)
        //                  employees:          all
        //                  customer company:   all the SAFs of their own company (incl. the ones raised by agent pass users of other companies)
        //                  contractor:         SAFs where their company is the Primary Contractor
        //                                      + agent pass: SAFs for a customer on their agent passes, raised (SAF author) by a profile of their own company
        //                                        that also holds an agent pass for that same customer
        //              a SAF not visible is shown as 'unavailable' in the time block list (no SAF number, no link, no text on the calendar day, only its colour)
        //              edit / cancel is further limited to the company that raised the SAF (isSafRaisedByUserCompany)
        //              returns a sql fragment starting with ' and ' ('' for employees), alias is the SAF table alias (optional)
        //              @@NOTE: field ids are literals (custrecord_twc_saf_customer / custrecord_twc_saf_primary_contractor / custrecord_twc_saf_author), oTWC_saf.js is not loaded here
        function getSafAccessFilter(userInfo, alias) {
            if (userInfo.isEmployee) { return ''; }
            var a = alias ? `${alias}.` : '';
            var companyId = parseInt(userInfo.companyProfile?.id) || 0;
            var conditions = [];

            if (userInfo.companyProfile?.isCustomer) {
                conditions.push(`${a}custrecord_twc_saf_customer = ${companyId}`);
            }
            if (userInfo.companyProfile?.isVendor) {
                conditions.push(`${a}custrecord_twc_saf_primary_contractor = ${companyId}`);
            }

            conditions.push(...getAgentPassConditions(userInfo, `${a}custrecord_twc_saf_customer`, `${a}custrecord_twc_saf_author`));

            // @@NOTE: nothing allowed => nothing shown
            if (conditions.length == 0) { return ' and 1 = 0 '; }
            return ` and (${conditions.join(' or ')}) `;
        }

        // @@IMPORTANT: Trouble Ticket visibility (Trouble Ticket locator list, Dashboards)
        //                  employees:          all
        //                  contractor:         tickets for a customer on their agent passes that is also on their company ACL
        //                  customer company:   tickets of their own company
        //                  contractor only:    in addition, only the tickets raised (author) by a profile of their own company
        //                  contractor:         also the tickets raised for their OWN company (a contractor raising a ticket saves its own company as the
        //                                      ticket customer, ui/modules/oTWC_troubleTicketUtils.js), they could not see them in the list (client issue, RED FM)
        //              returns a sql fragment starting with ' and ' ('' for employees), alias is the ticket table alias (optional)
        //              @@IMPORTANT: also used by the Trouble Ticket page / Site Info 'Existing Trouble Tickets' panel (data/oTWC_troubleTicketsUI.js)
        //              @@NOTE: field ids are literals (custrecord_twc_trbl_tkt_customer / custrecord_twc_trbl_tkt_author), oTWC_troubleTickets.js is not loaded here
        function getTktAccessFilter(userInfo, alias) {
            if (userInfo.isEmployee) { return ''; }
            var a = alias ? `${alias}.` : '';
            var allowedCustomers = [];

            if (userInfo.companyProfile?.isVendor || userInfo.companyProfile?.isBoth) {
                // @@NOTE the agent passes specifies what customers can be seen
                var agentPasses = coreSQL.first(`select custrecord_twc_prof_agent_passes as agent_passes from customrecord_twc_prof where id = ${userInfo.profile}`)?.agent_passes || '0';
                agentPasses = agentPasses.split(',').map(i => { return parseInt(i.trim()); })

                // @@NOTE: this filter will ensure that even if a customer was not removed from the agent passes field for a profile but was removed from the ACL list the profile will still not see it
                var aclList = coreSQL.run(`select custrecord_twc_acl_cust as cust from customrecord_twc_acl where isinactive = 'F' and custrecord_twc_acl_cont = ${userInfo.companyProfile.id}`)
                allowedCustomers = agentPasses.filter(ap => { return aclList.find(acl => { return acl.cust == ap; }) })
            }

            // @@NOTE: customers (or vendors that are also customers) see their company tickets, contractors their own company tickets (raised by them, see author filter below)
            if (userInfo.companyProfile?.id) { allowedCustomers.push(userInfo.companyProfile.id); }

            // @@NOTE: this is to ensure nothing is shown if no customers on the agent passes field
            if (allowedCustomers.length == 0) { allowedCustomers.push('0'); }

            var filter = ` and ${a}custrecord_twc_trbl_tkt_customer in (${allowedCustomers.join(',')}) `;

            if (userInfo.companyProfile?.isVendor && !userInfo.companyProfile?.isCustomer) {
                // @@NOTE: in addition vendors can only see what was created by their organization
                filter += ` and ${a}custrecord_twc_trbl_tkt_author in (select id from customrecord_twc_prof where custrecord_twc_prof_company = ${userInfo.companyProfile.id}) `;
            }
            return filter;
        }

        function isUserAllowedSaf(userInfo, safId) {
            if (userInfo.isEmployee) { return true; }
            return !!coreSQL.first(`select s.id from customrecord_twc_saf s where s.id = ${parseInt(safId) || 0} ${getSafAccessFilter(userInfo, 's')}`);
        }

        // @@IMPORTANT: SAF edit / cancel by external users (Issue 316): only the users of the company that raised the SAF, i.e. the company of the SAF Author profile
        //              (home company or linked via customrecord_twc_profilec). Other companies seeing the SAF (getSafAccessFilter) can only view / re-use it
        //              and do not see its MS / H&S documents. Employees: always true
        function isSafRaisedByUserCompany(userInfo, safId) {
            if (userInfo.isEmployee) { return true; }
            return !!coreSQL.first(`select s.id from customrecord_twc_saf s where s.id = ${parseInt(safId) || 0} ${getSafRaisedByUserCompanyFilter(userInfo, 's')}`);
        }

        // @@IMPORTANT: SAF edit (SAF page edit mode, saveNewSaf): customers / contractors => isSafRaisedByUserCompany (Issue 316)
        //              employees with FULL permission => any SAF, employees with EDIT permission => only the SAFs they authored (SAF Author = their profile)
        //              (client issue: a level 2 employee could edit someone else's SAF). Re-use / cancel / MS & H&S documents still follow isSafRaisedByUserCompany
        function canUserEditSaf(userInfo, safId) {
            if (!userInfo.isEmployee) { return isSafRaisedByUserCompany(userInfo, safId); }
            if (permissions.hasLevel(userInfo.permission, permissions.LEVEL.FULL)) { return true; }
            var profileId = parseInt(userInfo.profile) || 0;
            if (!profileId) { return false; }
            return !!coreSQL.first(`select s.id from customrecord_twc_saf s where s.id = ${parseInt(safId) || 0} and s.custrecord_twc_saf_author = ${profileId}`);
        }

        // @@NOTE: same rule as isSafRaisedByUserCompany as a sql fragment (SAF author profile of the user's company, home company or customrecord_twc_profilec)
        //         returns '' for employees, ' and ...' otherwise (nothing allowed without a company), alias = the SAF table alias (optional)
        //         used to restrict SAF Re-Use to the SAFs raised by the user's company (Issue 123: a customer cannot re-use a SAF raised by their primary contractor)
        function getSafRaisedByUserCompanyFilter(userInfo, alias) {
            if (userInfo.isEmployee) { return ''; }
            var a = alias ? `${alias}.` : '';
            var companyId = parseInt(userInfo.companyProfile?.id) || 0;
            if (!companyId) { return ' and 1 = 0 '; }
            return ` and ${a}custrecord_twc_saf_author in (
                select p.id from customrecord_twc_prof p
                where p.custrecord_twc_prof_company = ${companyId}
                or p.id in (select pc.${twcProfileCompany.Fields.PROFILE} from ${twcProfileCompany.Type} pc where pc.${twcProfileCompany.Fields.COMPANY} = ${companyId} and pc.isinactive = 'F')
            ) `;
        }

        function isUserAllowedSrf(userInfo, srfId) {
            if (userInfo.isEmployee) { return true; }
            return !!coreSQL.first(`select s.id from customrecord_twc_srf s where s.id = ${parseInt(srfId) || 0} ${getSrfAccessFilter(userInfo, 's')}`);
        }

        // @@NOTE: permission level of a feature that is not the current page's one (userInfo.permission.lvl is the current page's)
        //         scriptId = the feature Suitelet script id without 'customscript_' (e.g. 'otwc_sdsfiles_sl'), 0 = no permission row (or no permissions loaded:
        //         userInfo must be loaded with the request context, twcConfig.userInfo(context)). Administrator: FULL (oTWC_permissions.js: loadPermissions)
        function getFeatureLevel(userInfo, scriptId) {
            var list = userInfo?.permission?.allPermissions || userInfo?.permission?.permissions;
            if (!list) { return permissions.LEVEL.NONE; }
            var scriptInternalId = getScriptId(scriptId);
            var p = list.find(p => { return p.value == scriptInternalId; });
            return parseInt(p?.lvl) || permissions.LEVEL.NONE;
        }

        // @@IMPORTANT: the SDS (licence agreement) is customer information only: agent pass (contractor) users can never see / print / sign it
        //              only employees or users of the SRF customer company
        //              client request (NEXUS permissions): viewing / printing an SDS is controlled ONLY by the SDS permission ('SDS Files' feature on the
        //              'OSSMTWC - Role Feature List', at least VIEW), for everybody (employees included), not by the Space Request permission
        // @@HARDCODED :: SDS Files Suitelet script id (customscript_otwc_sdsfiles_sl)
        function canSeeSds(userInfo, srfCustomer) {
            if (getFeatureLevel(userInfo, 'otwc_sdsfiles_sl') < permissions.LEVEL.VIEW) { return false; }
            if (userInfo.isEmployee) { return true; }
            return !!userInfo.companyProfile?.isCustomer && !!srfCustomer && srfCustomer == userInfo.companyProfile.id;
        }

        function getUserPref(userInfo) {
            try {
                var userPref = recu.lookUp(userInfo.recordType, userInfo.recordId, FIELD_ENTITY_USER_PREF);
                if (userPref) { userPref = JSON.parse(userPref); }
                return userPref || {}
            } catch (error) {
                core.log.error('GET-USER-PREF', `${userInfo.recordType}:${userInfo.recordId} :: ${error.message}`);
                return {};
            }
        }

        function setUserPref(context, userPref) {
            var userInfo = null;
            try {
                userInfo = getUserInfo(context);
                recu.submit(userInfo.recordType, userInfo.recordId, FIELD_ENTITY_USER_PREF, userPref);

            } catch (error) {
                core.log.error('SET-USER-PREF', `${userInfo?.recordType}:${userInfo?.recordId} :: ${error.message}`);
            }
        }

        var _cfg = null;
        function getConfig() {
            if (!_cfg) {
                _cfg = {
                    GOOGLE_API_KEY: 'AIzaSyDp4Q94jOBatEUcelAa0HWn12Cv7jyKk5o'
                }
            }
            return _cfg;
        }



        function getScriptId(scriptId) {
            // @@NOTE: this will return the script id number based on the script id string
            return coreSQL.scalar({
                query: `select id from script where scriptid=?`,
                params: [`customscript_${scriptId}`]
            }) || 0;
        }

        return {
            SB: SB, 

            Fields: CUSTOM_FIELDS,

            ROOT_FILE_FOLDER: 'TL Files', // @@NOTE: this is duplicated on twc_utils.js
            CONTRACTOR_FLAG: CONTRACTOR_FLAG,
            CUSTOMER_FLAG: CUSTOMER_FLAG,
            PERMISSION_LEVEL: permissions.LEVEL,
            PERMISSION_FEATURE: permissions.FEATURE,
            hasPermissionLevel: permissions.hasLevel,           // (userInfo.permission, PERMISSION_LEVEL.X) => bool
            requirePermissionLevel: permissions.requireLevel,   // (userInfo, PERMISSION_LEVEL.X, 'action description') => throws
            PORTLET_STYLES_PROPS: 'height: 850px;',
            TOWERCOM_ENTITY: TOWERCOM_ENTITY,
            TKT_CASE_PROFILE: TKT_CASE_PROFILE,
            TKT_CASE_STATUS: TKT_CASE_STATUS,
            TKT_CASE_ASSIGNEE: TKT_CASE_ASSIGNEE,
            NO_REPLY: NO_REPLY,
            SAF_AWAIT_PHOTOS_MAIL_TEMPLATE: SAF_AWAIT_PHOTOS_MAIL_TEMPLATE,
            SAF_PHOTO_REQ_DELAY_DEFAULT: SAF_PHOTO_REQ_DELAY_DEFAULT,
            // @@NOTE: max size (MB) of a file uploaded by a non TL user (customers / contractors), TL employees have no limit (> 10MB files are saved in chunks, largeFiles/oTWC_largeFileSvc.js)
            //         checked in the browser when the file is picked (O/controls/oTWC_ui_input.js: readFile, set by ui/views/oTWC_baseView.js) and on the server (O/oTWC_nsFileUtils.js: checkUploadSize)
            MAX_UPLOAD_SIZE_MB_NON_TL: 10,

            userInfo: getUserInfo,
            getLoginProfile: getLoginProfile,
            getUserPref: getUserPref,
            setUserPref: setUserPref,
            getScriptId: getScriptId,
            getUserAllowedCustomers: getUserAllowedCustomers,
            isUserAllowedCustomers: isUserAllowedCustomers,
            getAgentPassCustomers: getAgentPassCustomers,
            getSrfAccessFilter: getSrfAccessFilter,
            isUserAllowedSrf: isUserAllowedSrf,
            getSafAccessFilter: getSafAccessFilter,
            isUserAllowedSaf: isUserAllowedSaf,
            isSafRaisedByUserCompany: isSafRaisedByUserCompany,
            canUserEditSaf: canUserEditSaf,
            getSafRaisedByUserCompanyFilter: getSafRaisedByUserCompanyFilter,
            getTktAccessFilter: getTktAccessFilter,
            canSeeSds: canSeeSds,
            getFeatureLevel: getFeatureLevel,
            cfg: getConfig,
            getNsTable: getNsTable,
            getFields: getCustomTableFields,

            isPowerUser: isPowerUser
        }
    });
