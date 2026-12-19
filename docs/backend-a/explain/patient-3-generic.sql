\pset pager off
SET plan_cache_mode = force_generic_plan;
\echo '### Q1-findPatient patient 3'
\echo '-- SQL: select p1_0.id,p1_0.tc_no,p1_0.full_name,p1_0.birth_date,p1_0.blood_type from patient p1_0 where p1_0.id=$1'
\echo '-- params: 3'
PREPARE q AS select p1_0.id,p1_0.tc_no,p1_0.full_name,p1_0.birth_date,p1_0.blood_type from patient p1_0 where p1_0.id=$1;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(3);
DEALLOCATE q;
\echo '### Q2-findLatestReport patient 3'
\echo '-- SQL: select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc fetch first 1 rows only'
\echo '-- params: 3'
PREPARE q AS select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc fetch first 1 rows only;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(3);
DEALLOCATE q;
\echo '### Q3-findItemsOfReport patient 3'
\echo '-- SQL: select lti1_0.report_id,lti1_0.id,lti1_0.test_code,lti1_0.test_name,lti1_0.result_value,lti1_0.unit,lti1_0.is_critical from lab_test_item lti1_0 where lti1_0.report_id=$1 order by lti1_0.id'
\echo '-- params: 101'
PREPARE q AS select lti1_0.report_id,lti1_0.id,lti1_0.test_code,lti1_0.test_name,lti1_0.result_value,lti1_0.unit,lti1_0.is_critical from lab_test_item lti1_0 where lti1_0.report_id=$1 order by lti1_0.id;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(101);
DEALLOCATE q;
\echo '### Q4-findReports patient 3'
\echo '-- SQL: select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc'
\echo '-- params: 3'
PREPARE q AS select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(3);
DEALLOCATE q;
\echo '### Q5-findItems patient 3'
\echo '-- SQL: select lti1_0.report_id,lti1_0.id,lti1_0.test_code,lti1_0.test_name,lti1_0.result_value,lti1_0.unit,lti1_0.is_critical from lab_test_item lti1_0 where lti1_0.report_id in ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) order by lti1_0.report_id,lti1_0.id'
\echo '-- params: 101,102,103,104,105,106,107,108,109,110,110,110,110,110,110,110'
PREPARE q AS select lti1_0.report_id,lti1_0.id,lti1_0.test_code,lti1_0.test_name,lti1_0.result_value,lti1_0.unit,lti1_0.is_critical from lab_test_item lti1_0 where lti1_0.report_id in ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) order by lti1_0.report_id,lti1_0.id;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(101,102,103,104,105,106,107,108,109,110,110,110,110,110,110,110);
DEALLOCATE q;
