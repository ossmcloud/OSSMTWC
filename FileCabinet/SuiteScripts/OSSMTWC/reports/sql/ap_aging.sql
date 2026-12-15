select  t.id, t.entity, BUILTIN.DF(t.entity) as vendor, t.type, t.tranid, t.trandate,
        ROUND(TO_DATE('{AS_OF_DATE}','YYYY-MM-DD') - {AGE_BY_DATE}) as tran_age_days,
        -tl.foreignamount - SIGN(-tl.foreignamount) * (NVL(p.applied,0) + NVL(n.applied,0)) as amount_due,
        -tl.foreignamount - SIGN(-tl.foreignamount) * (NVL(p.applied,0) + NVL(n.applied,0))
          + CASE WHEN t.type = 'VendBill' THEN -(NVL(t.basetotalaftertaxes,0) - t.foreigntotal)
                 ELSE (NVL(t.basetotalaftertaxes,0) - t.foreigntotal) END as amount_due_wht,
        CASE WHEN t.type = 'VendBill' THEN -(NVL(t.basetotalaftertaxes,0) - t.foreigntotal)
             ELSE (NVL(t.basetotalaftertaxes,0) - t.foreigntotal) END as wht_tax,
        t.duedate
from    transaction t
join    transactionline tl on tl.transaction = t.id
left join (
        select  lk.previousdoc as doc, SUM(ABS(lk.foreignamount)) as applied
        from    nexttransactionlinelink lk
        join    transaction pd on pd.id = lk.previousdoc
        join    transaction nd on nd.id = lk.nextdoc
        where   lk.linktype = 'Payment'
        and     CASE WHEN pd.trandate > nd.trandate THEN pd.trandate ELSE nd.trandate END <= TO_DATE('{AS_OF_DATE}','YYYY-MM-DD')
        group by lk.previousdoc
) p on p.doc = t.id
left join (
        select  lk.nextdoc as doc, SUM(ABS(lk.foreignamount)) as applied
        from    nexttransactionlinelink lk
        join    transaction pd on pd.id = lk.previousdoc
        join    transaction nd on nd.id = lk.nextdoc
        where   lk.linktype = 'Payment'
        and     CASE WHEN pd.trandate > nd.trandate THEN pd.trandate ELSE nd.trandate END <= TO_DATE('{AS_OF_DATE}','YYYY-MM-DD')
        group by lk.nextdoc
) n on n.doc = t.id
where   t.type in ('VendBill', 'VendCred')
and     tl.accountinglinetype = 'ACCOUNTSPAYABLE'
and     (t.type = 'VendCred' or t.approvalstatus = 2)
and     t.trandate <= TO_DATE('{AS_OF_DATE}','YYYY-MM-DD')
and     -tl.foreignamount - SIGN(-tl.foreignamount) * (NVL(p.applied,0) + NVL(n.applied,0)) != 0



UNION ALL



select  t.id, tl.entity, BUILTIN.DF(tl.entity) as vendor, t.type, t.tranid, t.trandate,
        ROUND(TO_DATE('{AS_OF_DATE}','YYYY-MM-DD') - t.trandate) as tran_age_days,
        -tl.foreignamount - SIGN(-tl.foreignamount) * (NVL(p.applied,0) + NVL(n.applied,0)) as amount_due,
        -tl.foreignamount - SIGN(-tl.foreignamount) * (NVL(p.applied,0) + NVL(n.applied,0)) as amount_due_wht,
        0 as wht_tax,
        t.trandate as duedate
from    transactionline tl
join    transaction t on t.id = tl.transaction
join    vendor v on v.id = tl.entity
left join (
        select  lk.previousdoc as doc, lk.previousline as line, SUM(ABS(lk.foreignamount)) as applied
        from    nexttransactionlinelink lk
        join    transaction pd on pd.id = lk.previousdoc
        join    transaction nd on nd.id = lk.nextdoc
        where   lk.linktype = 'Payment'
        and     CASE WHEN pd.trandate > nd.trandate THEN pd.trandate ELSE nd.trandate END <= TO_DATE('{AS_OF_DATE}','YYYY-MM-DD')
        group by lk.previousdoc, lk.previousline
) p on p.doc = t.id and p.line = tl.id
left join (
        select  lk.nextdoc as doc, lk.nextline as line, SUM(ABS(lk.foreignamount)) as applied
        from    nexttransactionlinelink lk
        join    transaction pd on pd.id = lk.previousdoc
        join    transaction nd on nd.id = lk.nextdoc
        where   lk.linktype = 'Payment'
        and     CASE WHEN pd.trandate > nd.trandate THEN pd.trandate ELSE nd.trandate END <= TO_DATE('{AS_OF_DATE}','YYYY-MM-DD')
        group by lk.nextdoc, lk.nextline
) n on n.doc = t.id and n.line = tl.id
where   t.type = 'Journal'
and     tl.accountinglinetype = 'ACCOUNTSPAYABLE'
and     t.approvalstatus = 2
and     t.trandate <= TO_DATE('{AS_OF_DATE}','YYYY-MM-DD')
and     -tl.foreignamount - SIGN(-tl.foreignamount) * (NVL(p.applied,0) + NVL(n.applied,0)) != 0