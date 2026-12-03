import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError, getApi } from '../lib/api';
import { Field, ghost, Heading, inkLink, note, primary, Problem, TextArea } from './AuthLayout';

// The API's answer to an address that is not let in yet: while the app is not open to everyone, only
// allowlisted addresses may sign in or sign up (backend api/README.md, "Who may sign in").
export const isUnderReview = (e: unknown) => e instanceof ApiError && e.code === 'email_under_review';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
type Problems = { email?: string; name?: string; organization?: string; form?: string };
// Which field each of the API's refusals belongs to.
const FIELD: Record<string, keyof Problems> = { bad_email: 'email', personal_email: 'email', name_required: 'name', organization_required: 'organization' };
const strong = { fontWeight: 500, color: 'var(--ink)', overflowWrap: 'anywhere' } as const;
const button = { boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' } as const;

// Shown in place of the sign-in or sign-up form after such an answer. It asks who the person is,
// sends that to the team as a request for access, then says the address is being reviewed.
// `email` is the address when the app knows it (it may not after Google, or from an old link);
// `name` and `organization` are what the sign-up form already has; `back` returns to the form.
export function UnderReview({ email: known = '', name: firstName = '', organization: firstOrg = '', intent = 'signin', via = 'email', back }: {
  email?: string; name?: string; organization?: string; intent?: 'signin' | 'signup'; via?: 'email' | 'google'; back?: () => void;
}) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState(firstName);
  const [organization, setOrganization] = useState(firstOrg);
  const [intro, setIntro] = useState('');
  const [problems, setProblems] = useState<Problems>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');
  const clear = (k: keyof Problems) => { if (problems[k] || problems.form) setProblems({ ...problems, [k]: undefined, form: undefined }); };

  const request = async (e: FormEvent) => {
    e.preventDefault();
    const to = known || email.trim();
    const p: Problems = {
      email: EMAIL.test(to) ? undefined : 'Enter your work email, like you@company.com.',
      name: name.trim() ? undefined : 'Enter your full name.',
      organization: organization.trim() ? undefined : 'Enter the name of your organization.',
    };
    setProblems(p);
    if (Object.values(p).some(Boolean)) return;
    setBusy(true);
    try {
      await getApi('/v1/auth/access-request', { email: to, name: name.trim(), organization: organization.trim(), intro: intro.trim(), intent, via });
      setSent(to);
    } catch (err) {
      const field = err instanceof ApiError ? FIELD[err.code] : undefined;
      // A problem with an address that was not typed here has no field to sit under.
      setProblems({ [(field === 'email' && known ? undefined : field) || 'form']: (err as Error).message });
    } finally { setBusy(false); }
  };

  if (sent) {
    return (
      <div role="status" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <Heading title="Your email is being reviewed">
          Thank you. We have your request: <strong style={strong}>{sent}</strong> is being reviewed for access, and we will be in touch within a week.
        </Heading>
        <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5, color: 'var(--ink)' }}>
          Try out our sandbox in the meantime. It has the same screens, with test assets to play around with.
        </p>
        <Link to="/sandbox/" className="btn btn-primary" style={{ ...primary, ...button }}>Open the sandbox</Link>
        <p style={{ ...note, fontFamily: "'Geist Mono', 'SF Mono', Menlo, Consolas, monospace" }}>app.promorphic.xyz/sandbox</p>
      </div>
    );
  }

  return (
    <>
      <Heading title="Request access">
        Thanks for your interest.{' '}
        <strong style={{ fontWeight: 600, color: 'var(--ink)' }}>Promorphic is not open for everyone yet.</strong>{' '}
        Tell us who you are, and we will review {known ? <strong style={strong}>{known}</strong> : 'your email'} for access.
      </Heading>
      <form noValidate onSubmit={request} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {!known && (
          <Field id="ar-email" label="Work email" type="email" name="email" autoComplete="email" placeholder="you@company.com"
            value={email} onChange={(e) => { setEmail(e.target.value); clear('email'); }} error={problems.email} />
        )}
        <Field id="ar-name" label="Full name" type="text" name="name" autoComplete="name" placeholder="Your name"
          value={name} onChange={(e) => { setName(e.target.value); clear('name'); }} error={problems.name} />
        <Field id="ar-org" label="Organization" type="text" name="organization" autoComplete="organization" placeholder="Where you work"
          value={organization} onChange={(e) => { setOrganization(e.target.value); clear('organization'); }} error={problems.organization} />
        <TextArea id="ar-intro" label="A short introduction (optional)" name="intro" maxLength={1000} placeholder="What you do, and what you would use Promorphic for"
          value={intro} onChange={(e) => { setIntro(e.target.value); clear('form'); }} />
        <Problem>{problems.form}</Problem>
        <button className="btn btn-primary" type="submit" style={primary} disabled={busy}>{busy ? 'Sending…' : 'Request access'}</button>
      </form>
      <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5, color: 'var(--ink)' }}>
        Or try out our sandbox instead. It has the same screens, with test assets to play around with.
      </p>
      <Link to="/sandbox/" className="btn btn-ghost" style={{ ...ghost, ...button }}>Open the sandbox</Link>
      {back && <p style={note}><button type="button" onClick={back} style={{ ...inkLink, font: 'inherit', background: 'none', border: 0, padding: '12px 0', textDecoration: 'underline', cursor: 'pointer' }}>Use a different email</button></p>}
    </>
  );
}
