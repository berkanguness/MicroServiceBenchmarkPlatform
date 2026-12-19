\pset pager off
SET plan_cache_mode = force_generic_plan;
\echo '### Q1-findPatient patient 2'
\echo '-- SQL: select p1_0.id,p1_0.tc_no,p1_0.full_name,p1_0.birth_date,p1_0.blood_type from patient p1_0 where p1_0.id=$1'
\echo '-- params: 2'
PREPARE q AS select p1_0.id,p1_0.tc_no,p1_0.full_name,p1_0.birth_date,p1_0.blood_type from patient p1_0 where p1_0.id=$1;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(2);
DEALLOCATE q;
\echo '### Q2-findLatestReport patient 2'
\echo '-- SQL: select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc fetch first 1 rows only'
\echo '-- params: 2'
PREPARE q AS select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc fetch first 1 rows only;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(2);
DEALLOCATE q;
\echo '### Q4-findReports patient 2'
\echo '-- SQL: select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc'
\echo '-- params: 2'
PREPARE q AS select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(2);
DEALLOCATE q;
