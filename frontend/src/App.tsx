// frontend/src/App.tsx
import { Switch, Route } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProviderWrapper } from "@/components/theme-provider";
import Navbar from "@/components/layout/navbar";
import Footer from "@/components/layout/footer";
import HomePage from "@/pages/home";
import Tenders from "@/pages/tenders";
import VendorDashboard from "@/pages/vendor-dashboard";
import AdminDashboard from "@/pages/admin-dashboard";
import PropertyCompare from "@/pages/property-compare";
import LoginPage from "@/pages/login";
import RegisterPage from "@/pages/register";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />
      <main className="flex-1">
        <Switch>
          <Route path="/"           component={HomePage} />
          <Route path="/tenders"    component={Tenders} />
          <Route path="/vendor"     component={VendorDashboard} />
          <Route path="/admin"      component={AdminDashboard} />
          <Route path="/properties" component={PropertyCompare} />
          <Route path="/login"      component={LoginPage} />
          <Route path="/register"   component={RegisterPage} />
          <Route                    component={NotFound} />
        </Switch>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProviderWrapper>
      <QueryClientProvider client={queryClient}>
        <Router />
        <Toaster />
      </QueryClientProvider>
    </ThemeProviderWrapper>
  );
}