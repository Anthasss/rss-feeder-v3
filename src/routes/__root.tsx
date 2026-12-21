import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  redirect,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import { AppShell } from '@/components/app-shell'
import { FanoutFetchProvider } from '@/components/fanout-fetch-provider'
import { SaranBatchProvider } from '@/components/saran-batch-provider'
import { THEME_STORAGE_KEY, ThemeProvider } from '@/components/theme-provider'
import { getSessionFn } from '@/server/auth'
import appCss from '../styles.css?url'

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t==='light'){document.documentElement.classList.remove('dark');}else{document.documentElement.classList.add('dark');}}catch(e){document.documentElement.classList.add('dark');}})();`

export const Route = createRootRoute({
  beforeLoad: async ({ location }) => {
    const { authenticated } = await getSessionFn()
    if (!authenticated && location.pathname !== '/login') {
      throw redirect({ to: '/login' })
    }
    if (authenticated && location.pathname === '/login') {
      throw redirect({ to: '/' })
    }
    return { authenticated }
  },
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'RSS Feed Collector',
      },
    ],
    links: [
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: '/favicon.svg',
      },
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  component: RootComponent,
  shellComponent: RootDocument,
})

function RootComponent() {
  return (
    <ThemeProvider>
      <SaranBatchProvider>
        <FanoutFetchProvider>
          <AppShell>
            <Outlet />
          </AppShell>
        </FanoutFetchProvider>
      </SaranBatchProvider>
    </ThemeProvider>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        {children}
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
