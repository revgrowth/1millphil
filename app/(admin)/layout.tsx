import AdminSidebar from "@/components/admin/sidebar"
import { ToastProvider } from "@/components/ui/toast"

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#1e1e1e] lg:flex-row">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto p-6 lg:p-8">{children}</main>
      <ToastProvider />
    </div>
  )
}
