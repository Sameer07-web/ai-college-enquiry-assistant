import { AdminEnquiriesPage } from './AdminEnquiriesPage';

export function AdminResponsesPage() {
  return (
    <AdminEnquiriesPage
      initialStatusFilter="RESPONDED"
      heading="Official Responses"
      description="Inspect delivered official staff replies and publish new responses for student enquiries."
    />
  );
}
