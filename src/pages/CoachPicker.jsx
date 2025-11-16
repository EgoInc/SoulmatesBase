import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Heart, Star, MessageSquare, Video, Search, Filter, Award } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

const SPECIALTIES = [
  { value: "all", label: "Все специализации", icon: "💼" },
  { value: "conflicts", label: "Конфликты", icon: "⚡" },
  { value: "jealousy", label: "Ревность", icon: "💔" },
  { value: "cohabitation", label: "Совместная жизнь", icon: "🏠" },
  { value: "intimacy", label: "Интимность", icon: "💕" },
  { value: "marriage", label: "Брак", icon: "💍" },
  { value: "parenting", label: "Родительство", icon: "👶" },
  { value: "communication", label: "Коммуникация", icon: "💬" },
  { value: "trust", label: "Доверие", icon: "🤝" }
];

export default function CoachPicker() {
  const navigate = useNavigate();
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [specialtyFilter, setSpecialtyFilter] = useState("all");
  const [languageFilter, setLanguageFilter] = useState("all");

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const user = await base44.auth.me();
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      
      if (profiles.length > 0) {
        setUserProfile(profiles[0]);
        
        if (profiles[0].couple_id) {
          const couples = await base44.entities.Couple.filter({ id: profiles[0].couple_id });
          if (couples.length > 0) {
            setCouple(couples[0]);
          }
        }
      }
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const { data: coaches = [], isLoading } = useQuery({
    queryKey: ['coaches'],
    queryFn: async () => {
      const allCoaches = await base44.entities.Coach.filter({ status: "approved" });
      return allCoaches.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
  });

  const filteredCoaches = coaches.filter(coach => {
    const matchesSearch = coach.display_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         coach.bio?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSpecialty = specialtyFilter === "all" || coach.specialties?.includes(specialtyFilter);
    const matchesLanguage = languageFilter === "all" || coach.languages?.includes(languageFilter);
    
    return matchesSearch && matchesSpecialty && matchesLanguage;
  });

  const handleSelectCoach = (coach, channel) => {
    navigate(createPageUrl(`BookSession?coachId=${coach.id}&channel=${channel}`));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-pink-600 to-purple-600 bg-clip-text text-transparent">
          Выберите коуча для спасения отношений
        </h1>
        <p className="text-gray-600 text-lg">
          Первая консультация бесплатна • Помогли тысячам пар
        </p>
      </div>

      {/* Filters */}
      <Card className="border-none shadow-lg">
        <CardContent className="p-6">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <Input
                placeholder="Поиск по имени или описанию..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>

            <Select value={specialtyFilter} onValueChange={setSpecialtyFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Специализация" />
              </SelectTrigger>
              <SelectContent>
                {SPECIALTIES.map((spec) => (
                  <SelectItem key={spec.value} value={spec.value}>
                    {spec.icon} {spec.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={languageFilter} onValueChange={setLanguageFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Язык" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все языки</SelectItem>
                <SelectItem value="Русский">Русский</SelectItem>
                <SelectItem value="English">English</SelectItem>
                <SelectItem value="Español">Español</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Coaches Grid */}
      <div className="grid md:grid-cols-2 gap-6">
        {filteredCoaches.map((coach, index) => (
          <motion.div
            key={coach.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <Card className="border-none shadow-xl hover:shadow-2xl transition-all h-full">
              <CardHeader>
                <div className="flex items-start gap-4">
                  {coach.photo ? (
                    <img
                      src={coach.photo}
                      alt={coach.display_name}
                      className="w-20 h-20 rounded-full object-cover border-4 border-pink-100"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center border-4 border-pink-100">
                      <Heart className="w-10 h-10 text-pink-500" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <h3 className="text-xl font-bold mb-1">{coach.display_name}</h3>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                        <span className="font-semibold">{coach.rating?.toFixed(1) || "5.0"}</span>
                      </div>
                      <span className="text-sm text-gray-500">
                        ({coach.reviews_count || 0} отзывов)
                      </span>
                    </div>
                    <Badge className="bg-green-100 text-green-700">
                      {coach.sessions_completed || 0} сессий
                    </Badge>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {coach.bio && (
                  <p className="text-gray-700 text-sm line-clamp-3">{coach.bio}</p>
                )}

                {/* Specialties */}
                {coach.specialties && coach.specialties.length > 0 && (
                  <div>
                    <p className="text-sm font-semibold text-gray-700 mb-2">Специализации:</p>
                    <div className="flex flex-wrap gap-2">
                      {coach.specialties.slice(0, 3).map((spec) => {
                        const specialty = SPECIALTIES.find(s => s.value === spec);
                        return (
                          <Badge key={spec} variant="secondary" className="bg-purple-100 text-purple-700">
                            {specialty?.icon} {specialty?.label || spec}
                          </Badge>
                        );
                      })}
                      {coach.specialties.length > 3 && (
                        <Badge variant="outline">+{coach.specialties.length - 3}</Badge>
                      )}
                    </div>
                  </div>
                )}

                {/* Languages */}
                {coach.languages && coach.languages.length > 0 && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <span>🗣️</span>
                    <span>{coach.languages.join(", ")}</span>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <Button
                    onClick={() => handleSelectCoach(coach, "chat")}
                    className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700"
                  >
                    <MessageSquare className="w-4 h-4 mr-2" />
                    Чат
                  </Button>
                  <Button
                    onClick={() => handleSelectCoach(coach, "video")}
                    className="bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700"
                  >
                    <Video className="w-4 h-4 mr-2" />
                    Видео
                  </Button>
                </div>

                <p className="text-center text-sm text-green-600 font-semibold">
                  ✓ Первая консультация бесплатна
                </p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {filteredCoaches.length === 0 && (
        <Card className="border-none shadow-xl p-12 text-center">
          <Filter className="w-16 h-16 mx-auto mb-4 text-gray-400" />
          <h2 className="text-2xl font-bold mb-2">Коучи не найдены</h2>
          <p className="text-gray-600">
            Попробуйте изменить фильтры или поисковый запрос
          </p>
        </Card>
      )}
    </div>
  );
}