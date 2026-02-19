import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { User, Mail, Calendar, Shield, Loader2, CheckCircle } from "lucide-react";

export default function ProfilePage() {
  const [, navigate] = useLocation();
  const [user, setUser] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
  });

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      const parsed = JSON.parse(userData);
      setUser(parsed);
      setFormData({
        full_name: parsed.full_name || "",
        email: parsed.email || "",
      });
    }
  }, []);

  const getInitials = () => {
    if (!user) return "U";
    if (user.full_name) {
      return user.full_name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    return user.username?.slice(0, 2).toUpperCase() || "U";
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError("");
    setSuccess("");
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <h1 className="text-3xl font-bold mb-8">My Profile</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

        {/* Left - Avatar Card */}
        <Card className="md:col-span-1 h-fit">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <Avatar className="w-24 h-24">
                <AvatarFallback className="bg-gradient-to-br from-blue-600 to-purple-600 text-white text-2xl font-bold">
                  {getInitials()}
                </AvatarFallback>
              </Avatar>
              <div>
                <h2 className="text-xl font-bold">{user.full_name || user.username}</h2>
                <p className="text-muted-foreground text-sm">@{user.username}</p>
              </div>
              <Badge className={
                user.role === "admin" 
                ? "bg-red-600" 
                : user.role === "vendor" 
                ? "bg-green-600" 
                : "bg-gradient-to-r from-blue-600 to-purple-600"
             }>
                <Shield className="w-3 h-3 mr-1" />
                {user.role === "admin" ? "Admin" : user.role === "vendor" ? "Vendor" : "User"}
            </Badge>
              <Separator />
              <div className="w-full space-y-2 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="w-4 h-4" />
                  <span className="truncate">{user.email}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <User className="w-4 h-4" />
                  <span>@{user.username}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  <span>Member since 2024</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right - Info Cards */}
        <div className="md:col-span-2 space-y-6">

          {/* Account Info */}
          <Card>
            <CardHeader>
              <CardTitle>Account Information</CardTitle>
              <CardDescription>Your account details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">USERNAME</Label>
                  <p className="font-medium">@{user.username}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">EMAIL</Label>
                  <p className="font-medium">{user.email}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">FULL NAME</Label>
                  <p className="font-medium">{user.full_name || "Not set"}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-muted-foreground text-xs">USER ID</Label>
                  <p className="font-medium text-xs text-muted-foreground truncate">{user.id}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Navigate to key sections</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                <Button variant="outline" onClick={() => navigate("/tenders")} className="w-full">
                  View Tenders
                </Button>
                <Button variant="outline" onClick={() => navigate("/vendor")} className="w-full">
                  Vendor Dashboard
                </Button>
                <Button variant="outline" onClick={() => navigate("/admin")} className="w-full">
                  Admin Analytics
                </Button>
                <Button variant="outline" onClick={() => navigate("/properties")} className="w-full">
                  Property Compare
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Danger Zone */}
          <Card className="border-red-200 dark:border-red-900">
            <CardHeader>
              <CardTitle className="text-red-600">Danger Zone</CardTitle>
              <CardDescription>Irreversible actions</CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="destructive"
                onClick={() => {
                  localStorage.removeItem("token");
                  localStorage.removeItem("user");
                  navigate("/login");
                }}
              >
                Logout from Account
              </Button>
            </CardContent>
          </Card>

        </div>
      </div>
    </div>
  );
}