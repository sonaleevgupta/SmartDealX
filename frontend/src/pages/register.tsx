// frontend/src/pages/register.tsx
import { useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, setToken, setUser } from "@/lib/auth";
import { Link } from "wouter";
import { Building2 } from "lucide-react";

interface FormState {
  username: string;
  email: string;
  password: string;
  role: string;
  company_name: string;
  phone: string;
  specialty: string;
  address: string;
}

const INITIAL: FormState = {
  username: "", email: "", password: "", role: "vendor",
  company_name: "", phone: "", specialty: "", address: "",
};

export default function RegisterPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<FormState>(INITIAL);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.role === "vendor" && !form.company_name) {
      toast({ title: "Company name is required for vendors", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: { role: string } }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setToken(data.token);
      setUser(data.user);
      toast({ title: "Account created! Welcome to SmartDealX 🎉" });
      navigate(data.user.role === "admin" ? "/admin" : "/vendor");
    } catch (err: unknown) {
      toast({
        title: "Registration failed",
        description: err instanceof Error ? err.message : "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-[90vh] px-4 py-8">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-primary text-primary-foreground mx-auto mb-3">
            <Building2 className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-bold font-heading">Create Account</h1>
          <p className="text-muted-foreground">Join SmartDealX today</p>
        </div>

        <Card className="shadow-lg border-border/50">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">Register</CardTitle>
            <CardDescription>Fill in the details below to get started</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Role selection */}
              <div className="space-y-2">
                <Label>Account Type</Label>
                <Select value={form.role} onValueChange={v => setForm(p => ({ ...p, role: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="vendor">🏢 Vendor / Bidder</SelectItem>
                    <SelectItem value="admin">🛡 Administrator</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="username">Username *</Label>
                  <Input id="username" name="username" placeholder="johndoe" value={form.username} onChange={handleChange} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email *</Label>
                  <Input id="email" name="email" type="email" placeholder="you@company.com" value={form.email} onChange={handleChange} required />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password *</Label>
                <Input id="password" name="password" type="password" placeholder="Minimum 8 characters" value={form.password} onChange={handleChange} required minLength={8} />
              </div>

              {/* Vendor-only fields */}
              {form.role === "vendor" && (
                <div className="space-y-4 pt-2 border-t">
                  <p className="text-sm font-medium text-muted-foreground pt-2">Vendor Details</p>
                  <div className="space-y-2">
                    <Label htmlFor="company_name">Company Name *</Label>
                    <Input id="company_name" name="company_name" placeholder="TechSolutions Pvt Ltd" value={form.company_name} onChange={handleChange} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone</Label>
                      <Input id="phone" name="phone" placeholder="+91 98765 43210" value={form.phone} onChange={handleChange} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="specialty">Specialty</Label>
                      <Input id="specialty" name="specialty" placeholder="IT Infrastructure" value={form.specialty} onChange={handleChange} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">Address</Label>
                    <Input id="address" name="address" placeholder="Mumbai, Maharashtra" value={form.address} onChange={handleChange} />
                  </div>
                </div>
              )}

              <Button type="submit" className="w-full h-11 text-base mt-2" disabled={loading}>
                {loading ? "Creating account…" : "Create Account"}
              </Button>
            </form>

            <p className="mt-4 text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="text-primary font-medium hover:underline">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}