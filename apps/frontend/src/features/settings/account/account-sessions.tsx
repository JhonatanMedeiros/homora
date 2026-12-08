import { SessionsList } from './sessions-list';
import { SignInActivity } from './sign-in-activity';

/** Where the account signed in from, and the sessions that are still open. */
export function AccountSessions({ refreshKey }: { refreshKey: number }) {
  return (
    <>
      <SignInActivity refreshKey={refreshKey} />
      <SessionsList refreshKey={refreshKey} />
    </>
  );
}
