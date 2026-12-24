import { Outlet } from "react-router-dom"
import { AppSidebar } from "./sidebar/app-sidebar"
import { SidebarProvider, SidebarTrigger } from "./ui/sidebar"

export function Layout() {
  return (
    <SidebarProvider>
      <AppSidebar />
      <main className="flex-1">
        <SidebarTrigger />
        <Outlet />
      </main>
    </SidebarProvider>
  )
}

// import type { ReactNode } from "react"
// import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
// import { AppSidebar } from "./sidebar/app-sidebar"

// interface LayoutProps {
//   children: ReactNode
// }

// export function Layout({ children }: LayoutProps) {
//   return (
//     <SidebarProvider>
//       <AppSidebar />
//       <main className="flex-1">
//         <SidebarTrigger />
//         {children}
//       </main>
//     </SidebarProvider>
//   )
// }