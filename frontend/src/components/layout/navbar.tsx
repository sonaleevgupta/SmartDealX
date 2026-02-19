// frontend/src/components/layout/navbar.tsx
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Building2, FileText, BarChart3, Home, Menu,
  Bell, LogOut, LogIn, UserPlus, Home as HomeIcon
} from "lucide-react";
import { useState, useEffect } from "react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "./theme-toggle";
import { getUser, removeToken, isLoggedIn, isAdmin, apiFetch } from "@/lib/auth";
import { useQuery } from "@tanstack/react-query";

interface Notification {
  id: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export default function Navbar() {
  const [location, navigate] = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const user = getUser();
  const loggedIn = isLoggedIn();

  // Poll for notifications every 30 seconds
  const { data: notifications = [] } = useQuery<Notification[]>({
    queryKey: ["/api/notifications"],
    queryFn: () => apiFetch<Notification[]>("/notifications"),
    enabled: loggedIn,
    refetchInterval: 30_000,
  });

  const unread = notifications.filter(n => !n.is_read).length;

  const handleLogout = () => {
    removeToken();
    navigate("/");
    window.location.reload(); // refresh to clear all state
  };

  const navItems = [
    { name: "Home",             path: "/",           icon: <HomeIcon  className="w-4 h-4 mr-2" /> },
    { name: "Tenders",          path: "/tenders",    icon: <FileText  className="w-4 h-4 mr-2" /> },
    { name: "Property Compare", path: "/properties", icon: <Home      className="w-4 h-4 mr-2" /> },
    ...(loggedIn && !isAdmin() ? [{ name: "My Dashboard", path: "/vendor", icon: <Building2 className="w-4 h-4 mr-2" /> }] : []),
    ...(isAdmin()              ? [{ name: "Admin",        path: "/admin",  icon: <BarChart3  className="w-4 h-4 mr-2" /> }] : []),
  ];

  return (
    <nav className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex items-center justify-between h-16 px-4 mx-auto md:px-8">
        {/* Logo */}
        <Link href="/" className="flex items-center space-x-2">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary text-primary-foreground">
            <span className="text-lg font-bold">S</span>
          </div>
          <span className="text-xl font-bold tracking-tight font-heading">SmartDealX</span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex md:items-center md:space-x-6">
          {navItems.map(item => (
            <Link key={item.path} href={item.path}>
              <div className={`flex items-center text-sm font-medium transition-colors hover:text-primary cursor-pointer ${location === item.path ? "text-primary" : "text-muted-foreground"}`}>
                {item.icon}{item.name}
              </div>
            </Link>
          ))}
        </div>

        {/* Desktop Right */}
        <div className="hidden md:flex md:items-center md:gap-3">
          <ThemeToggle />

          {loggedIn && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                  <Bell className="w-4 h-4" />
                  {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuLabel className="flex justify-between">
                  Notifications
                  {unread > 0 && <Badge variant="secondary">{unread} new</Badge>}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {notifications.length === 0 ? (
                  <div className="py-4 text-center text-sm text-muted-foreground">No notifications</div>
                ) : (
                  notifications.slice(0, 6).map(n => (
                    <DropdownMenuItem key={n.id} className="flex flex-col items-start gap-0.5 py-2">
                      <span className={`text-sm ${!n.is_read ? "font-medium" : "text-muted-foreground"}`}>{n.message}</span>
                      <span className="text-xs text-muted-foreground">{new Date(n.created_at).toLocaleDateString("en-IN")}</span>
                    </DropdownMenuItem>
                  ))
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {loggedIn ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <div className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
                    {user?.username?.[0]?.toUpperCase() || "U"}
                  </div>
                  {user?.username}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>
                  <p className="font-medium">{user?.username}</p>
                  <p className="text-xs text-muted-foreground font-normal capitalize">{user?.role}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-red-600 cursor-pointer">
                  <LogOut className="w-4 h-4 mr-2" /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex gap-2">
              <Link href="/login">
                <Button variant="ghost" size="sm" className="gap-1"><LogIn className="w-4 h-4" /> Login</Button>
              </Link>
              <Link href="/register">
                <Button size="sm" className="gap-1"><UserPlus className="w-4 h-4" /> Register</Button>
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Nav */}
        <div className="md:hidden flex items-center gap-2">
          <ThemeToggle />
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon"><Menu className="w-5 h-5" /></Button>
            </SheetTrigger>
            <SheetContent side="right">
              <div className="flex flex-col space-y-4 mt-8">
                {navItems.map(item => (
                  <Link key={item.path} href={item.path} onClick={() => setIsOpen(false)}>
                    <div className={`flex items-center p-2 text-lg font-medium rounded-md hover:bg-muted ${location === item.path ? "text-primary bg-muted/50" : "text-foreground"}`}>
                      {item.icon}{item.name}
                    </div>
                  </Link>
                ))}
                <div className="border-t pt-4 space-y-2">
                  {loggedIn ? (
                    <Button variant="destructive" className="w-full gap-2" onClick={handleLogout}>
                      <LogOut className="w-4 h-4" /> Logout
                    </Button>
                  ) : (
                    <>
                      <Link href="/login" onClick={() => setIsOpen(false)}>
                        <Button variant="outline" className="w-full gap-2"><LogIn className="w-4 h-4" /> Login</Button>
                      </Link>
                      <Link href="/register" onClick={() => setIsOpen(false)}>
                        <Button className="w-full gap-2"><UserPlus className="w-4 h-4" /> Register</Button>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </nav>
  );
}