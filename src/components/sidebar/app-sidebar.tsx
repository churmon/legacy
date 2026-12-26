import * as React from "react"
import {
  AudioWaveform,
  Bot,
  Command,
  Frame,
  GalleryVerticalEnd,
  Map,
  PieChart,
  Settings2,
  SquareTerminal,
} from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { TeamSwitcher } from "./team-switcher"
import { NavMain } from "./nav-main"
// import { NavProjects } from "./nav-projects"
import { NavUser } from "./nav-user"
import { useAuth } from "@/context/AuthContext"
import { buildAppwriteFileViewUrl } from "@/lib/profile-file-client"

const data = {
  teams: [
    {
      name: "LEGACY",
      logo: GalleryVerticalEnd,
      plan: "Transport",
    },
    {
      name: "Acme Corp.",
      logo: AudioWaveform,
      plan: "Startup",
    },
    {
      name: "Evil Corp.",
      logo: Command,
      plan: "Free",
    },
  ],
  navMain: [
    {
      title: "Vehicle Checks",
      url: "#",
      icon: SquareTerminal,
      isActive: true,
      items: [
        {
          title: "My Checklists",
          url: "/my-checklists",
        },

        {
          title: "Checklists Feed",
          url: "/dashboard",
        },
      ],
    },
    {
      title: "ADMIN",
      url: "#",
      icon: Bot,
      items: [
        {
          title: "Users",
          url: "/admin/users",
        },
        {
          title: "Vehicles Lists",
          url: "/admin/vehicles",
        },
      ],
    },
    {
      title: "Settings",
      url: "#",
      icon: Settings2,
      items: [
        {
          title: "General",
          url: "#",
        },
        {
          title: "Team",
          url: "#",
        },
        {
          title: "Billing",
          url: "#",
        },
        {
          title: "Limits",
          url: "#",
        },
      ],
    },
  ],
  projects: [
    {
      name: "Design Engineering",
      url: "#",
      icon: Frame,
    },
    {
      name: "Sales & Marketing",
      url: "#",
      icon: PieChart,
    },
    {
      name: "Travel",
      url: "#",
      icon: Map,
    },
  ],
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user: authUser, profile } = useAuth()
  const isAdmin = profile?.role?.toLowerCase() === "admin"
  const navItems = isAdmin
    ? data.navMain
    : data.navMain.filter((item) => item.title !== "ADMIN")
  const profileImage = profile?.img
    ? profile.img.startsWith("http")
      ? profile.img
      : buildAppwriteFileViewUrl(profile.img)
    : ""
  const user = {
    name:
      [profile?.name, profile?.surname].filter(Boolean).join(" ") ||
      authUser?.name ||
      authUser?.email ||
      "User",
    email: profile?.email || authUser?.email || "",
    avatar: profileImage,
  }

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher teams={data.teams} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navItems} />
        {/* <NavProjects projects={data.projects} /> */}
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
