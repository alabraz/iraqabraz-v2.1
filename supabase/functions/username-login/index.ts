// Supabase Edge Function: username-login
// Single-Admin Authentication ONLY: resolves primary Admin username -> internal Auth email
// strictly inside server-side secret context using SUPABASE_SERVICE_ROLE_KEY.
// Team member login scopes are explicitly disabled per Section 7 security policy.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,32}$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed.' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const requestedScope = typeof body?.scope === 'string' ? body.scope.trim().toLowerCase() : 'admin';

    if (requestedScope === 'team') {
      return new Response(JSON.stringify({ error: 'Team portal logins are disabled.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!USERNAME_RE.test(username) || !password) {
      return new Response(JSON.stringify({ error: 'Invalid username or password.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Edge Function environment is incomplete.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: identity } = await adminClient
      .from('internal_auth_identities')
      .select('user_id, internal_email, account_scope')
      .ilike('username', username)
      .eq('account_scope', 'admin')
      .maybeSingle();

    let internalEmail = identity?.internal_email ? String(identity.internal_email) : '';
    let userId = identity?.user_id ? String(identity.user_id) : '';

    if (!internalEmail) {
      const { data: profileMatch } = await adminClient
        .from('profiles')
        .select('id, email')
        .ilike('username', username)
        .maybeSingle();
      if (profileMatch?.id && profileMatch?.email) {
        userId = String(profileMatch.id);
        internalEmail = String(profileMatch.email);
      }
    }

    if (!internalEmail || !userId) {
      return new Response(JSON.stringify({ error: 'Invalid username or password.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const publicClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: signInData, error: signInErr } = await publicClient.auth.signInWithPassword({
      email: internalEmail,
      password,
    });

    if (signInErr || !signInData.session || !signInData.user) {
      return new Response(JSON.stringify({ error: 'Invalid username or password.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const [{ data: profile }, { data: roleRows }] = await Promise.all([
      adminClient
        .from('profiles')
        .select('full_name, is_active, permissions, username')
        .eq('id', userId)
        .maybeSingle(),
      adminClient
        .from('user_roles')
        .select('role')
        .eq('user_id', userId),
    ]);

    if (!profile || profile.is_active === false) {
      return new Response(JSON.stringify({ error: 'Account is disabled.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const roles = (roleRows || []).map((r) => String(r.role));
    const isPrimaryAdmin = roles.some((r) => r === 'SUPER_ADMIN' || r === 'ADMIN');

    if (!isPrimaryAdmin) {
      return new Response(JSON.stringify({ error: 'Invalid username or password.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Never return internalEmail to browser
    return new Response(
      JSON.stringify({
        access_token: signInData.session.access_token,
        refresh_token: signInData.session.refresh_token,
        expires_in: signInData.session.expires_in,
        user: {
          id: userId,
          username: profile.username || username,
          display_name: profile.full_name || username,
          roles,
          permissions: Array.isArray(profile.permissions) ? profile.permissions : [],
        },
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Authentication failed.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
