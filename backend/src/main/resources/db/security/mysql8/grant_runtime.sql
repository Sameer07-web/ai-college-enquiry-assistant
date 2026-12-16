-- Apply only through controlled DBA tooling after migrations and bootstrap controls
-- have been installed. The reconciler rejects unexpected host variants before grants.
CALL college_control.reconcile_mysql_principal('college_app', '%');
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'college_app'@'%';
CALL college_control.assert_runtime_security_triggers();

-- Read access for repository lookups, authorization, configuration, and reporting.
GRANT SELECT ON college_enquiry.enquiries TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.users TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.colleges TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.college_memberships TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.verification_tokens TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.SPRING_SESSION TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.SPRING_SESSION_ATTRIBUTES TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.enquiry_responses TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.enquiry_status_history TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.student_profiles TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.saved_colleges TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.notifications TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.role_permissions TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.documents TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.document_chunks TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.document_processing_jobs TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.conversations TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.messages TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.message_citations TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.message_feedback TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.subscription_plans TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.tenant_subscriptions TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.usage_metrics TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.platform_audit_logs TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.college_audit_logs TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.support_tickets TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.user_mfa_secrets TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.student_documents TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.notification_preferences TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.college_ai_settings TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.rag_evaluation_datasets TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.rag_evaluation_questions TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.rag_evaluation_runs TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.rag_evaluation_results TO 'college_app'@'%';
GRANT SELECT ON college_enquiry.platform_admin_bootstrap_claim TO 'college_app'@'%';
GRANT SELECT ON college_control.database_environment_identity TO 'college_app'@'%';

-- Each DML verb is granted only where a runtime write path uses it.
GRANT INSERT, UPDATE ON college_enquiry.enquiries TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.users TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.colleges TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.college_memberships TO 'college_app'@'%';
GRANT INSERT, UPDATE, DELETE ON college_enquiry.verification_tokens TO 'college_app'@'%';
GRANT INSERT, UPDATE, DELETE ON college_enquiry.SPRING_SESSION TO 'college_app'@'%';
GRANT INSERT, UPDATE, DELETE ON college_enquiry.SPRING_SESSION_ATTRIBUTES TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.enquiry_responses TO 'college_app'@'%';
GRANT INSERT ON college_enquiry.enquiry_status_history TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.student_profiles TO 'college_app'@'%';
GRANT INSERT, DELETE ON college_enquiry.saved_colleges TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.notifications TO 'college_app'@'%';
GRANT INSERT, UPDATE, DELETE ON college_enquiry.documents TO 'college_app'@'%';
GRANT INSERT, DELETE ON college_enquiry.document_chunks TO 'college_app'@'%';
GRANT INSERT, UPDATE, DELETE ON college_enquiry.document_processing_jobs TO 'college_app'@'%';
GRANT INSERT, UPDATE, DELETE ON college_enquiry.conversations TO 'college_app'@'%';
GRANT INSERT ON college_enquiry.messages TO 'college_app'@'%';
GRANT INSERT ON college_enquiry.message_citations TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.message_feedback TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.tenant_subscriptions TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.usage_metrics TO 'college_app'@'%';
GRANT INSERT ON college_enquiry.platform_audit_logs TO 'college_app'@'%';
GRANT INSERT ON college_enquiry.college_audit_logs TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.support_tickets TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.user_mfa_secrets TO 'college_app'@'%';
GRANT INSERT, DELETE ON college_enquiry.student_documents TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.notification_preferences TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.college_ai_settings TO 'college_app'@'%';
GRANT INSERT, UPDATE, DELETE ON college_enquiry.rag_evaluation_datasets TO 'college_app'@'%';
GRANT INSERT, UPDATE, DELETE ON college_enquiry.rag_evaluation_questions TO 'college_app'@'%';
GRANT INSERT, UPDATE ON college_enquiry.rag_evaluation_runs TO 'college_app'@'%';
GRANT INSERT ON college_enquiry.rag_evaluation_results TO 'college_app'@'%';

-- V13 tenant enrichment & V14/V15 public catalog tables
GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.college_profiles TO 'college_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.college_courses TO 'college_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.college_fees TO 'college_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.public_colleges TO 'college_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.public_college_profiles TO 'college_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.public_college_courses TO 'college_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.public_college_fees TO 'college_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON college_enquiry.public_college_sources TO 'college_app'@'%';
GRANT SELECT, INSERT ON college_enquiry.public_college_audit_logs TO 'college_app'@'%';

-- No runtime INSERT/UPDATE/DELETE on the singleton claim or trusted control identity.
-- Role and protected bootstrap-audit triggers are installed by the DBA bootstrap script.
