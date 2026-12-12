/** Server-side backstop for functions that use service-role queries. */
export async function emailStepUpAllowed(client: { rpc: (name: string) => PromiseLike<{ data: boolean | null; error: unknown }> }): Promise<boolean> {
  const enforcement = await client.rpc('email_step_up_enforced');
  if (enforcement.error) return false;
  if (!enforcement.data) return true; // staged rollout, server switch is off
  const verified = await client.rpc('email_step_up_verified');
  return !verified.error && verified.data === true;
}
