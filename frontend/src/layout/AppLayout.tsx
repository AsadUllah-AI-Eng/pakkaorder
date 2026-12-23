/** App frame: sidebar (a slide-in sheet on narrow screens), header with title, model badge, theme toggle. */
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { LogoMark } from '@/components/Logo'
import { ModelBadge } from '@/components/ModelBadge'
import { ThemeToggle } from '@/components/ThemeToggle'
import { cn } from '@/lib/utils'
import { NAV } from './nav'

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-3 py-1">
      <LogoMark className="size-8" />
      <div className="leading-tight">
        <p className="font-semibold tracking-tight">PakkaOrder</p>
        <p className="text-xs text-muted-foreground">COD order verification</p>
      </div>
    </div>
  )
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map(({ path, title, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          end={path === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
              isActive
                ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground',
            )
          }
        >
          {({ isActive }) => (
            <>
              <Icon aria-hidden className={cn('size-4', isActive && 'text-primary')} />
              {title}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const title = NAV.find((n) => n.path === pathname)?.title ?? 'Not found'

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      {/* Background on the full-height grid column, so it reaches the page bottom; the nav itself stays sticky */}
      <div className="hidden border-r bg-sidebar lg:block">
        <aside className="sticky top-0 flex h-dvh flex-col gap-6 p-3">
          <Brand />
          <NavLinks />
        </aside>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-64 gap-6 bg-sidebar p-3">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">PakkaOrder pages</SheetDescription>
          <Brand />
          <NavLinks onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Open navigation"
            onClick={() => setMenuOpen(true)}
          >
            <Menu aria-hidden />
          </Button>
          <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
          <div className="ml-auto flex items-center gap-2">
            <ModelBadge />
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>

        <footer className="border-t px-4 py-4 text-xs text-muted-foreground sm:px-6">
          Data: Pakistan's Largest E-Commerce Dataset (Kaggle), 2016–2018 · Research prototype for MGT16502
        </footer>
      </div>
    </div>
  )
}
