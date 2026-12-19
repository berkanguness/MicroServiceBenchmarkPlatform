\pset pager off
SET plan_cache_mode = force_generic_plan;
\echo '### Q1-findPatient patient 1'
\echo '-- SQL: select p1_0.id,p1_0.tc_no,p1_0.full_name,p1_0.birth_date,p1_0.blood_type from patient p1_0 where p1_0.id=$1'
\echo '-- params: 1'
PREPARE q AS select p1_0.id,p1_0.tc_no,p1_0.full_name,p1_0.birth_date,p1_0.blood_type from patient p1_0 where p1_0.id=$1;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(1);
DEALLOCATE q;
\echo '### Q2-findLatestReport patient 1'
\echo '-- SQL: select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc fetch first 1 rows only'
\echo '-- params: 1'
PREPARE q AS select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc fetch first 1 rows only;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(1);
DEALLOCATE q;
\echo '### Q3-findItemsOfReport patient 1'
\echo '-- SQL: select lti1_0.report_id,lti1_0.id,lti1_0.test_code,lti1_0.test_name,lti1_0.result_value,lti1_0.unit,lti1_0.is_critical from lab_test_item lti1_0 where lti1_0.report_id=$1 order by lti1_0.id'
\echo '-- params: 1'
PREPARE q AS select lti1_0.report_id,lti1_0.id,lti1_0.test_code,lti1_0.test_name,lti1_0.result_value,lti1_0.unit,lti1_0.is_critical from lab_test_item lti1_0 where lti1_0.report_id=$1 order by lti1_0.id;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(1);
DEALLOCATE q;
\echo '### Q4-findReports patient 1'
\echo '-- SQL: select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc'
\echo '-- params: 1'
PREPARE q AS select lr1_0.id,lr1_0.doctor_name,lr1_0.sample_type,lr1_0.created_at from lab_report lr1_0 where lr1_0.patient_id=$1 order by lr1_0.created_at desc,lr1_0.id desc;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(1);
DEALLOCATE q;
\echo '### Q5-findItems patient 1'
\echo '-- SQL: select lti1_0.report_id,lti1_0.id,lti1_0.test_code,lti1_0.test_name,lti1_0.result_value,lti1_0.unit,lti1_0.is_critical from lab_test_item lti1_0 where lti1_0.report_id in ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,$38,$39,$40,$41,$42,$43,$44,$45,$46,$47,$48,$49,$50,$51,$52,$53,$54,$55,$56,$57,$58,$59,$60,$61,$62,$63,$64,$65,$66,$67,$68,$69,$70,$71,$72,$73,$74,$75,$76,$77,$78,$79,$80,$81,$82,$83,$84,$85,$86,$87,$88,$89,$90,$91,$92,$93,$94,$95,$96,$97,$98,$99,$100,$101,$102,$103,$104,$105,$106,$107,$108,$109,$110,$111,$112,$113,$114,$115,$116,$117,$118,$119,$120,$121,$122,$123,$124,$125,$126,$127,$128) order by lti1_0.report_id,lti1_0.id'
\echo '-- params: 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100'
PREPARE q AS select lti1_0.report_id,lti1_0.id,lti1_0.test_code,lti1_0.test_name,lti1_0.result_value,lti1_0.unit,lti1_0.is_critical from lab_test_item lti1_0 where lti1_0.report_id in ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,$38,$39,$40,$41,$42,$43,$44,$45,$46,$47,$48,$49,$50,$51,$52,$53,$54,$55,$56,$57,$58,$59,$60,$61,$62,$63,$64,$65,$66,$67,$68,$69,$70,$71,$72,$73,$74,$75,$76,$77,$78,$79,$80,$81,$82,$83,$84,$85,$86,$87,$88,$89,$90,$91,$92,$93,$94,$95,$96,$97,$98,$99,$100,$101,$102,$103,$104,$105,$106,$107,$108,$109,$110,$111,$112,$113,$114,$115,$116,$117,$118,$119,$120,$121,$122,$123,$124,$125,$126,$127,$128) order by lti1_0.report_id,lti1_0.id;
EXPLAIN (ANALYZE, BUFFERS) EXECUTE q(1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100);
DEALLOCATE q;
