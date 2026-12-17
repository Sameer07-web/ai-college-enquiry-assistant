interface Env {
  BACKEND_ORIGIN?: string;
}

function sanitizeSetCookie(headerValue: string): string {
  return headerValue.replace(/;\s*Domain=[^;]+/gi, '');
}

export const onRequest = async (context: {
  request: Request;
  env: Env;
}): Promise<Response> => {
  const rawOrigin = context.env.BACKEND_ORIGIN?.trim() ?? '';
  let backendBase: string;
  try {
    const parsedOrigin = new URL(rawOrigin);
    if (
      parsedOrigin.protocol !== 'https:' ||
      parsedOrigin.username ||
      parsedOrigin.password ||
      (parsedOrigin.pathname && parsedOrigin.pathname !== '/') ||
      parsedOrigin.search ||
      parsedOrigin.hash
    ) {
      throw new Error('Invalid backend origin');
    }
    backendBase = parsedOrigin.origin;
  } catch {
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Backend origin is not configured',
        data: null,
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }

  const incomingUrl = new URL(context.request.url);
  if (!incomingUrl.pathname.startsWith('/api/')) {
    return new Response(
      JSON.stringify({ success: false, message: 'Forbidden proxy path', data: null }),
      { status: 403, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const targetUrl = `${backendBase}${incomingUrl.pathname}${incomingUrl.search}`;
  const forwardHeaders = new Headers(context.request.headers);
  forwardHeaders.delete('host');
  forwardHeaders.set('x-forwarded-host', incomingUrl.host);
  forwardHeaders.set('x-forwarded-proto', incomingUrl.protocol.replace(':', ''));

  const method = context.request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers: forwardHeaders,
      body: hasBody ? context.request.body : undefined,
      redirect: 'manual',
    });

    const responseHeaders = new Headers(upstream.headers);
    const getSetCookie = (upstream.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    if (typeof getSetCookie === 'function') {
      const cookies = getSetCookie.call(upstream.headers);
      if (cookies.length > 0) {
        responseHeaders.delete('set-cookie');
        for (const cookie of cookies) {
          responseHeaders.append('set-cookie', sanitizeSetCookie(cookie));
        }
      }
    } else {
      const single = upstream.headers.get('set-cookie');
      if (single) {
        responseHeaders.set('set-cookie', sanitizeSetCookie(single));
      }
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch {
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Unable to reach backend service',
        data: null,
      }),
      {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }
};
