/**
 * `App` loads its screens on demand. A test that waits for a screen must not also pay for loading
 * it: the first test of a file spent most of its wait on that import, and on a busy runner all of it.
 */
import '@/app-routes';
import '@/pages/auth-page';
