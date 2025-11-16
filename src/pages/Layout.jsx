
import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { Heart, Users, Target, Calendar, MessageCircle, User, Menu, X, Award, Sparkles, BookOpen, Search } from "lucide-react";
import NotificationCenter from "./components/NotificationCenter";
import Footer from "./components/Footer";

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const [userProfile, setUserProfile] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUserProfile();
  }, []);

  const loadUserProfile = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      if (profiles.length > 0) {
        setUserProfile(profiles[0]);
      }
    } catch (error) {
      console.error("Error loading profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const navigationItems = userProfile?.account_type === "coach"
    ? [
        { title: "Кабинет", url: createPageUrl("CoachDashboard"), icon: Award },
        { title: "Сессии", url: createPageUrl("CoachingSessions"), icon: Calendar },
        { title: "Профиль", url: createPageUrl("Profile"), icon: User },
      ]
    : userProfile?.status === "in_couple" 
    ? [
        { title: "Поиск", url: createPageUrl("CoupleSearch"), icon: Search },
        { title: "Чат", url: createPageUrl("CoupleChat"), icon: MessageCircle },
        { title: "Пара", url: createPageUrl("CoupleProfile"), icon: Heart },
        { title: "События", url: createPageUrl("Events"), icon: Calendar },
        { title: "Профиль", url: createPageUrl("Profile"), icon: User },
      ]
    : [
        { title: "Поиск", url: createPageUrl("Discover"), icon: Heart },
        { title: "Матчи", url: createPageUrl("Matches"), icon: MessageCircle },
        { title: "Достижения", url: createPageUrl("Achievements"), icon: Award },
        { title: "Профиль", url: createPageUrl("Profile"), icon: User },
      ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-pink-50 via-purple-50 to-orange-50">
        <div className="animate-pulse text-pink-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-orange-50 flex flex-col">
      <style>{`
        :root {
          --primary: #ec4899;
          --primary-dark: #db2777;
          --secondary: #a855f7;
          --accent: #fb923c;
        }
      `}</style>

      {/* Header */}
      <header className="bg-white/80 backdrop-blur-lg border-b border-pink-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Link to={createPageUrl(
              userProfile?.account_type === "coach" ? "CoachDashboard" :
              userProfile?.status === "in_couple" ? "CoupleProfile" : "Discover"
            )} className="flex items-center gap-2">
              <div className="w-10 h-10 bg-gradient-to-br from-pink-500 to-purple-500 rounded-full flex items-center justify-center shadow-lg">
                <Heart className="w-6 h-6 text-white fill-white" />
              </div>
              <span className="text-2xl font-bold bg-gradient-to-r from-pink-600 to-purple-600 bg-clip-text text-transparent">
                Soulmates
              </span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-6">
              {navigationItems.map((item) => (
                <Link
                  key={item.title}
                  to={item.url}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all duration-200 ${
                    location.pathname === item.url
                      ? "bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow-lg"
                      : "text-gray-600 hover:bg-pink-50"
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium">{item.title}</span>
                </Link>
              ))}
              
              {/* Notification Center */}
              {currentUser && (
                <NotificationCenter userId={currentUser.id} />
              )}
            </nav>

            {/* Mobile Menu Button */}
            <div className="flex items-center gap-2 md:hidden">
              {currentUser && (
                <NotificationCenter userId={currentUser.id} />
              )}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg hover:bg-pink-50"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-pink-100 px-4 py-4">
            <nav className="flex flex-col gap-2">
              {navigationItems.map((item) => (
                <Link
                  key={item.title}
                  to={item.url}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                    location.pathname === item.url
                      ? "bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow-lg"
                      : "text-gray-600 hover:bg-pink-50"
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium">{item.title}</span>
                </Link>
              ))}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto px-4 py-6 pb-24 md:pb-6 w-full">
        {children}
      </main>

      {/* Footer */}
      <Footer />

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-lg border-t border-pink-100 px-4 py-3 z-50">
        <div className="flex items-center justify-around">
          {navigationItems.slice(0, 5).map((item) => (
            <Link
              key={item.title}
              to={item.url}
              className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-all duration-200 ${
                location.pathname === item.url
                  ? "text-pink-600 scale-110"
                  : "text-gray-400"
              }`}
            >
              <item.icon className={`w-6 h-6 ${location.pathname === item.url ? "fill-pink-100" : ""}`} />
              <span className="text-xs font-medium">{item.title}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
