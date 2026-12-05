import { ErrorPage } from '@/components/error-page';

/** A server failure using the shared recovery action. */
export default function ErrorPageDemo() {
    return <ErrorPage status={500} recoveryHref="#/dashboard" isSignedIn />;
}
