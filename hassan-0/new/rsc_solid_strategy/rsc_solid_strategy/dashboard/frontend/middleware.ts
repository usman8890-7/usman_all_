import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  const pathname = url.pathname.toLowerCase();

  // Root landing page
  if (pathname === '/index.html') {
    url.pathname = '/';
    return NextResponse.redirect(url, 301);
  }
  if (pathname === '/') {
    return NextResponse.rewrite(new URL('/index.html', request.url));
  }

  // Sign In / Login routes
  if (pathname === '/signin' || pathname === '/login' || pathname === '/auth/login') {
    return NextResponse.rewrite(new URL('/signin.html', request.url));
  }

  // Sign Up / Register routes
  if (pathname === '/signup' || pathname === '/register' || pathname === '/auth/signup') {
    return NextResponse.rewrite(new URL('/signup.html', request.url));
  }

  // Pricing route
  if (pathname === '/pricing') {
    return NextResponse.rewrite(new URL('/pricing.html', request.url));
  }

  // Checkout / Subscribe route
  if (pathname === '/checkout' || pathname === '/subscribe') {
    return NextResponse.rewrite(new URL('/checkout.html', request.url));
  }

  // Forgot password route
  if (pathname === '/forgot-password' || pathname === '/auth/forgot-password') {
    return NextResponse.rewrite(new URL('/forgot-password.html', request.url));
  }
}

export const config = {
  matcher: [
    '/',
    '/index.html',
    '/signin',
    '/signin.html',
    '/login',
    '/auth/login',
    '/signup',
    '/signup.html',
    '/register',
    '/auth/signup',
    '/pricing',
    '/pricing.html',
    '/checkout',
    '/checkout.html',
    '/subscribe',
    '/forgot-password',
    '/forgot-password.html',
    '/auth/forgot-password',
  ],
};
