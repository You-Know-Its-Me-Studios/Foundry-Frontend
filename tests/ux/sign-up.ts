import { expect, type Page } from "@playwright/test";

type Member = { name: string; handle: string; email: string; password: string };

/** The code from the latest sign-up email to `email`, captured by the identity test server. */
export async function signUpCode(page: Page, controls: string, email: string) {
  let code: string | undefined;
  await expect
    .poll(
      async () => {
        const messages = (await (await page.request.get(`${controls}/mail`)).json()) as {
          to: string;
          title: string;
          body: string;
        }[];
        code = messages
          .filter(row => row.to === email && row.title === "Your Foundry Sign-Up Code")
          .at(-1)
          ?.body.match(/\b(\d{6})\b/)?.[1];
        return !!code;
      },
      { message: "Captured sign-up code email" }
    )
    .toBe(true);
  return code!;
}

/** Signs a new member up through the API as the sign-up screen does (Backend src/auth.ts): the
 * published Terms and the age confirmation, then the six-digit code emailed to them, read from the
 * identity test server's captured mail. Confirming the code creates the account with a verified
 * email and signs this browser in. */
export async function signUp(page: Page, api: string, controls: string, member: Member) {
  const csrf = async () =>
    (await (await page.request.get(`${api}/auth/session`)).json()).csrfToken as string;
  const terms = await (await page.request.get(`${api}/auth/registration-terms`)).json();
  const started = await page.request.post(`${api}/auth/register`, {
    headers: { "X-CSRF-Token": await csrf() },
    data: {
      ...member,
      intent: "explore",
      ageConfirmed: true,
      terms: {
        policyId: terms.policyId,
        digest: terms.digest,
        guidelinesPolicyId: terms.guidelinesPolicyId,
        guidelinesDigest: terms.guidelinesDigest,
        statement: terms.statement
      }
    }
  });
  expect(started.status(), await started.text()).toBe(202);
  const { registrationId } = await started.json();
  const code = await signUpCode(page, controls, member.email);
  const verified = await page.request.post(`${api}/auth/register/verify`, {
    headers: { "X-CSRF-Token": await csrf() },
    data: { registrationId, code }
  });
  expect(verified.status(), await verified.text()).toBe(201);
  return (await verified.json()).profile as { id: string; handle: string };
}
