# 05 — Web UI (shadcn ported to Base UI) + layout + Tailwind v4

The web app uses **shadcn-style components, but built on `@base-ui/react`** (Base
UI) instead of Radix. Base UI is the successor primitive library from the Radix
team; its composition model differs, and that difference is load-bearing — get
it wrong and every component breaks.

## ⚠️ The single most important rule: `render`, not `asChild`

Base UI composes via a **`render` prop**; Radix uses `asChild`. This stack is
all Base UI, so:

```tsx
// ✅ Base UI — pass the element to render via `render`
<Button render={<Link to="/tasks/new" />}>New task</Button>
<Dialog.Trigger render={<Button variant="outline">Open</Button>} />

// ❌ Radix pattern — does NOT work here, breaks the component
<Button asChild><Link to="/tasks/new">New task</Link></Button>
```

### Do NOT blindly run `shadcn add` in this app

The stock shadcn registry emits **Radix** components using `asChild`. Running
`bunx shadcn@latest add dialog` will overwrite your Base UI version with a Radix
one and break every `render={...}` call site. Two safe paths:

1. **Preferred:** copy the component from a Base UI reference (the reference web
   app's `src/components/ui/*.tsx`) or hand-port the shadcn component to Base UI
   (swap the import to `@base-ui/react/<part>`, type props as
   `<Part>.Props`, replace `asChild` usages with `render`).
2. If you *do* use the CLI to fetch a starting point, treat its output as a Radix
   draft and convert it to Base UI before wiring it in — never ship it as-is.

`components.json` still describes a normal shadcn setup (so the CLI *can* be used
deliberately), but the components themselves are Base UI:

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "default",
  "rsc": false,
  "tsx": true,
  "tailwind": { "config": "", "css": "src/index.css", "baseColor": "zinc", "cssVariables": true, "prefix": "" },
  "iconLibrary": "lucide",
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" }
}
```

`tailwind.config: ""` is intentional — Tailwind v4 has no JS config.

## Anatomy of a Base UI component

```tsx
// src/components/ui/button.tsx
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        outline: "border bg-background hover:bg-accent",
        ghost: "hover:bg-accent",
      },
      size: { default: "h-9 px-4", sm: "h-8 px-3", icon: "size-9" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({
  className, variant = "default", size = "default", ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
export { Button, buttonVariants };
```

Key tells vs Radix shadcn: props typed as `ButtonPrimitive.Props`, imports from
`@base-ui/react/<part>` (`/dialog`, `/select`, `/popover`, `/menu`, …), and
composition through `render`.

`src/lib/utils.ts` is the standard `cn`:

```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }
```

## Tailwind v4 — theme in CSS, no JS config

```css
/* src/index.css */
@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --font-sans: 'Inter Variable', sans-serif;
  --color-primary: var(--primary);
  --color-background: var(--background);
  --radius-lg: var(--radius);
  /* add domain tokens here, e.g. --color-profit / --color-loss for finance UIs */
}

:root { --primary: oklch(0.21 0 0); --background: oklch(1 0 0); --radius: 0.625rem; }
.dark { --primary: oklch(0.92 0 0); --background: oklch(0.14 0 0); }
```

The Vite plugin (`@tailwindcss/vite`, added in `04`) is all the wiring Tailwind
v4 needs — no `tailwind.config.js`, no PostCSS file.

## Layout — sidebar shell composed in the `(app)` layout route

The authed shell uses the shadcn **sidebar** primitives. The layout route renders
the sidebar + an inset (header + scrollable main), with `<Outlet/>` for pages:

```tsx
// src/routes/(app)/layout.tsx (shell portion; auth gate from 03-auth.md sits above)
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SiteHeader } from "@/components/layout/site-header";
import { Outlet } from "@tanstack/react-router";

<SidebarProvider>
  <AppSidebar variant="sidebar" collapsible="icon" />
  <SidebarInset>
    <SiteHeader />
    <main className="flex flex-1 flex-col gap-4 p-4 md:gap-6 md:p-6">
      <Outlet />
    </main>
  </SidebarInset>
</SidebarProvider>
```

`AppSidebar` renders nav groups from a data array, with links composed via
`render`:

```tsx
const NAV = [{ title: "Dashboard", url: "/", icon: LayoutDashboard }, { title: "Tasks", url: "/tasks", icon: ListTodo }];
// inside the menu:
<SidebarMenuButton render={<Link to={item.url} />}>
  <item.icon /> <span>{item.title}</span>
</SidebarMenuButton>
```

Component folders:

```
src/components/
├── ui/        # Base UI primitives (button, dialog, sidebar, card, form, sonner, …)
└── layout/    # app-sidebar, site-header, theme-provider, theme-toggle, providers
```

Toasts use `sonner` (`<Toaster richColors position="top-right" />` near the
router); icons use `lucide-react`.

→ Next: `06-mobile-expo.md`
