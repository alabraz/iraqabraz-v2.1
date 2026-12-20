// Supabase Edge Function: admin-accounts
// Restricted strictly to the primary SUPER_ADMIN account to rotate their own password
// or display profile. Team login account provisioning and extra admin creation are disabled.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'PATCH, OPTIONS',
};

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,32}$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'PATCH') {
    return new Response(
      JSON.stringify({
        error: 'Creating additional admin or team login accounts is disabled. Only the primary Admin account is authorized.',
      }),
      { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Edge Function environment is incomplete.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const authHeader = req.headers.get('Authorization') || '';
  const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!jwt) {
    return new Response(JSON.stringify({ error: 'Authentication required.' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: callerAuth, error: callerErr } = await adminClient.auth.getUser(jwt);
  if (callerErr || !callerAuth.user) {
    return new Response(JSON.stringify({ error: 'Invalid session token.' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const callerId = callerAuth.user.id;
  const [{ data: callerRoles }, { data: callerProfile }] = await Promise.all([
    adminClient.from('user_roles').select('role').eq('user_id', callerId),
    adminClient.from('profiles').select('is_active, username').eq('id', callerId).maybeSingle(),
  ]);

  if (!callerProfile || callerProfile.is_active === false) {
    return new Response(JSON.stringify({ error: 'Caller account is disabled.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const roles = (callerRoles || []).map((r) => String(r.role));
  const isSuperAdmin = roles.includes('SUPER_ADMIN');
  if (!isSuperAdmin) {
    return new Response(JSON.stringify({ error: 'Only the primary Super Admin may update credentials.' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const targetId = typeof body?.userId === 'string' && body.userId ? body.userId : callerId;

    if (targetId !== callerId) {
      return new Response(JSON.stringify({ error: 'Multi-admin/team account modifications are disabled.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (typeof body?.password === 'string' && body.password.length >= 8) {
      await adminClient.auth.admin.updateUserById(callerId, { password: body.password });
    }

    const profileUpdate: Record<string, unknown> = {};
    if (typeof body?.displayName === 'string' && body.displayName.trim()) {
      profileUpdate.full_name = body.displayName.trim();
    }
    if (typeof body?.username === 'string' && USERNAME_RE.test(body.username.trim().toLowerCase())) {
      const nextUsername = body.username.trim().toLowerCase();
      profileUpdate.username = nextUsername;
      await adminClient.from('internal_auth_identities').update({ username: nextUsername }).eq('user_id', callerId);
    }

    if (Object.keys(profileUpdate).length > 0) {
      await adminClient.from('profiles').update(profileUpdate).eq('id', callerId);
    }

    await adminClient.from('activity_logs').insert({
      actor_user_id: callerId,
      actor_username: callerProfile.username || 'abraz',
      actor_email: callerProfile.username || 'abraz',
      action: 'PRIMARY_ADMIN_UPDATED',
      entity_type: 'account',
      entity_id: callerId,
      summary: 'Primary Admin updated self credentials/profile',
      metadata: { updatedFields: Object.keys(profileUpdate) },
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Account operation failed.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
