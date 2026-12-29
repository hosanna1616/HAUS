import 'server-only';
import GoogleProvider from 'next-auth/providers/google';

export const authOptions = {
  providers: [GoogleProvider({
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    httpOptions: { timeout: 15000 }, // the 3.5 s default fails on slow links
  })],
  session: { strategy: 'jwt' },
  pages: { signIn: '/signin', error: '/signin' },
  callbacks: {
    signIn: ({ account, profile }) => account?.provider !== 'google' || profile?.email_verified === true,
  },
};
