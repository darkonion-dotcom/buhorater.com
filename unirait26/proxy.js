import { NextResponse } from 'next/server'

const rateLimitMap = new Map()

export function proxy(request) {
  const { pathname } = request.nextUrl
  const userAgent = request.headers.get('user-agent') || ''

  // Permite el paso a robots de búsqueda
  const esBotBuscador = /googlebot|google-inspectiontool|bingbot|slurp|duckduckbot/i.test(userAgent)

  const country = request.headers.get('cf-ipcountry') || request.headers.get('x-vercel-ip-country')

  // Solo bloquea por país si intentan PUBLICAR una reseña y la cabecera indica explícitamente un país distinto a MX
  // Si country es null (sin cabecera), permite el paso para no bloquear usuarios reales
  if (
    process.env.NODE_ENV === 'production' &&
    !esBotBuscador &&
    pathname.startsWith('/api/resenas') &&
    request.method === 'POST' &&
    country &&
    country !== 'MX'
  ) {
    return new NextResponse(
      JSON.stringify({ error: "Solo se permiten reseñas desde México. Si usas iCloud Private Relay o VPN, desactívalo para publicar." }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    )
  }

  if (pathname.startsWith('/api/')) {
    const ip = request.headers.get('cf-connecting-ip') || request.ip || request.headers.get('x-forwarded-for') || 'unknown'
    
    const ahora = Date.now()
    const ventanaTiempo = 10000 
    const limitePeticiones = 15 

    if (!rateLimitMap.has(ip)) {
      rateLimitMap.set(ip, { cuenta: 1, inicio: ahora })
      return NextResponse.next()
    }

    const registro = rateLimitMap.get(ip)

    if (ahora - registro.inicio > ventanaTiempo) {
      registro.cuenta = 1
      registro.inicio = ahora
      return NextResponse.next()
    }

    if (registro.cuenta >= limitePeticiones) {
      return new NextResponse(
        JSON.stringify({ error: "Demasiadas peticiones. Intenta de nuevo en 10 segundos." }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      )
    }

    registro.cuenta++
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/api/resenas/:path*',
    '/api/maestros/:path*',
    '/api/profesor/:path*',
    '/api/contador/:path*',
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}