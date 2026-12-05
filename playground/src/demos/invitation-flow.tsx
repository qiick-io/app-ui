import { InvitationFlow } from '@/components/auth/invitation-flow';

/** Preview the new invitee's credential choice. */
export default function InvitationFlowDemo() {
    return (
        <InvitationFlow
            state="credentials"
            email="member@example.com"
            passwordHref="#/"
            passkeyHref="#/"
        />
    );
}
