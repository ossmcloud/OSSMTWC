select  id, entity, BUILTIN.DF(entity) as vendor, type, tranid, trandate, ROUND(CURRENT_DATE - tranDate) as tran_age_days,
        foreignamountunpaid as amount_due, 
        foreignamountunpaid + -(basetotalaftertaxes - foreigntotal) as amount_due_wht,
        -(basetotalaftertaxes - foreigntotal) as wht_tax,
        duedate 
from    transaction 
where   type = 'VendBill'
and     foreignamountunpaid != 0
and     approvalstatus = 2
and     trandate <= CURRENT_DATE 



UNION ALL



select  id, entity, BUILTIN.DF(entity) as vendor, type, tranid, trandate, ROUND(CURRENT_DATE - tranDate) as tran_age_days,
        (foreignpaymentamountunused) * -1 as amount_due, 
        (foreignpaymentamountunused + -(basetotalaftertaxes - foreigntotal)) * -1 as amount_due_wht,
        (basetotalaftertaxes - foreigntotal) as wht_tax,
         duedate 
from    transaction 
where   type = 'VendCred'
and     foreignpaymentamountunused != 0
and     trandate <= CURRENT_DATE 



UNION ALL



select  t.id, tl.entity, BUILTIN.DF(tl.entity) as vendor, t.type, t.tranid, t.trandate, ROUND(CURRENT_DATE - t.tranDate) as tran_age_days,
        -NVL(tl.foreignpaymentamountunused, tl.foreignamount) as amount_due, 
        -NVL(tl.foreignpaymentamountunused, tl.foreignamount) as amount_due_wht,
        0 as wht_tax,
        null as duedate 
from    transactionline tl
join    transaction t on t.id = tl.transaction
join    vendor v on v.id = tl.entity
left join nexttransactionlinelink as lk on lk.previousdoc = t.id and lk.previousline = tl.id
where   t.type = 'Journal'
and     tl.accountinglinetype = 'ACCOUNTSPAYABLE'
and     (NVL(tl.foreignpaymentamountunused, tl.foreignamount) + NVL(lk.foreignamount, 0)) !=0
--and     NVL(tl.foreignpaymentamountunused, tl.foreignamount)!=0
and     t.approvalstatus = 2
and     trandate <= CURRENT_DATE 