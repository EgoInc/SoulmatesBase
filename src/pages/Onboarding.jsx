import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Heart, Users, Award } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function Onboarding() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkUserStatus();
  }, []);

  const checkUserStatus = async () => {
    try {
      const currentUser = await base44.auth.me();
      setUser(currentUser);

      // Проверяем есть ли уже профиль
      const profiles = await base44.entities.UserProfile.filter({ user_id: currentUser.id });
      if (profiles.length > 0) {
        const profile = profiles[0];
        
        // Редирект в зависимости от типа аккаунта
        if (profile.account_type === "coach") {
          navigate(createPageUrl("CoachDashboard"));
        } else if (profile.status === "in_couple") {
          navigate(createPageUrl("CoupleProfile"));
        } else {
          navigate(createPageUrl("Discover"));
        }
      }
    } catch (error) {
      console.error("Error checking user status:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleChoice = (choice) => {
    if (choice === "single") {
      navigate(createPageUrl("Profile"));
    } else if (choice === "couple") {
      navigate(createPageUrl("CreateCoupleOnboarding"));
    } else if (choice === "coach") {
      navigate(createPageUrl("CoachOnboarding"));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-pink-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-5xl w-full space-y-8">
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="w-20 h-20 bg-gradient-to-br from-pink-500 to-purple-500 rounded-full flex items-center justify-center shadow-2xl">
              <Heart className="w-12 h-12 text-white fill-white" />
            </div>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-pink-600 to-purple-600 bg-clip-text text-transparent">
            Добро пожаловать в Soulmates
          </h1>
          <p className="text-xl text-gray-600">
            Выберите, как вы хотите начать
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Single Option */}
          <Card 
            className="cursor-pointer hover:shadow-2xl transition-all duration-300 border-2 hover:border-pink-300 group overflow-hidden"
            onClick={() => handleChoice("single")}
          >
            <div className="h-2 bg-gradient-to-r from-pink-400 to-pink-600" />
            <CardHeader className="text-center pb-4">
              <div className="flex justify-center mb-4">
                <div className="w-20 h-20 bg-pink-100 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Heart className="w-10 h-10 text-pink-500" />
                </div>
              </div>
              <CardTitle className="text-2xl">Я ищу партнера</CardTitle>
              <CardDescription className="text-base mt-2">
                Создайте профиль и начните знакомиться
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pb-6">
              <div className="space-y-2 text-sm text-gray-600">
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-pink-500 rounded-full" />
                  Поиск романтического партнера
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-pink-500 rounded-full" />
                  Взаимные лайки и матчи
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-pink-500 rounded-full" />
                  Личные чаты
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-pink-500 rounded-full" />
                  Возможность создать пару
                </p>
              </div>
              <Button className="w-full bg-gradient-to-r from-pink-500 to-pink-600 hover:from-pink-600 hover:to-pink-700 mt-4">
                Начать поиск
              </Button>
            </CardContent>
          </Card>

          {/* Couple Option */}
          <Card 
            className="cursor-pointer hover:shadow-2xl transition-all duration-300 border-2 hover:border-purple-300 group overflow-hidden"
            onClick={() => handleChoice("couple")}
          >
            <div className="h-2 bg-gradient-to-r from-purple-400 to-purple-600" />
            <CardHeader className="text-center pb-4">
              <div className="flex justify-center mb-4">
                <div className="w-20 h-20 bg-purple-100 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Users className="w-10 h-10 text-purple-500" />
                </div>
              </div>
              <CardTitle className="text-2xl">Мы уже пара</CardTitle>
              <CardDescription className="text-base mt-2">
                Создайте профиль пары и найдите друзей
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pb-6">
              <div className="space-y-2 text-sm text-gray-600">
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-purple-500 rounded-full" />
                  Общий профиль пары
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-purple-500 rounded-full" />
                  Поиск друзей и других пар
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-purple-500 rounded-full" />
                  Совместные цели и достижения
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-purple-500 rounded-full" />
                  Таймлайн отношений
                </p>
              </div>
              <Button className="w-full bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 mt-4">
                Создать пару
              </Button>
            </CardContent>
          </Card>

          {/* Coach Option */}
          <Card 
            className="cursor-pointer hover:shadow-2xl transition-all duration-300 border-2 hover:border-blue-300 group overflow-hidden"
            onClick={() => handleChoice("coach")}
          >
            <div className="h-2 bg-gradient-to-r from-blue-400 to-indigo-600" />
            <CardHeader className="text-center pb-4">
              <div className="flex justify-center mb-4">
                <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Award className="w-10 h-10 text-blue-500" />
                </div>
              </div>
              <CardTitle className="text-2xl">Я Love Coach</CardTitle>
              <CardDescription className="text-base mt-2">
                Помогайте парам укреплять отношения
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pb-6">
              <div className="space-y-2 text-sm text-gray-600">
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full" />
                  Профессиональный коуч
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full" />
                  Проводите сессии с парами
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full" />
                  Получайте доход за помощь
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 bg-blue-500 rounded-full" />
                  Требуется верификация
                </p>
              </div>
              <Button className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 mt-4">
                Стать коучем
              </Button>
            </CardContent>
          </Card>
        </div>

        <p className="text-center text-sm text-gray-500">
          Вы всегда сможете изменить статус в настройках профиля
        </p>
      </div>
    </div>
  );
}