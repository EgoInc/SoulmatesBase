import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Award, Calendar, Star, DollarSign, Users, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export default function CoachDashboard() {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [coach, setCoach] = useState(null);

  useEffect(() => {
    loadCoachData();
  }, []);

  const loadCoachData = async () => {
    try {
      const currentUser = await base44.auth.me();
      setUser(currentUser);

      const profiles = await base44.entities.UserProfile.filter({ user_id: currentUser.id });
      if (profiles.length > 0) {
        setUserProfile(profiles[0]);
        
        if (profiles[0].coach_id) {
          const coaches = await base44.entities.Coach.filter({ id: profiles[0].coach_id });
          if (coaches.length > 0) {
            setCoach(coaches[0]);
          }
        }
      }
    } catch (error) {
      console.error("Error loading coach data:", error);
    }
  };

  const { data: sessions = [] } = useQuery({
    queryKey: ['coachSessions', coach?.id],
    queryFn: async () => {
      const allSessions = await base44.entities.CoachingSession.filter({ coach_id: coach.id });
      
      const enrichedSessions = await Promise.all(
        allSessions.map(async (session) => {
          const couples = await base44.entities.Couple.filter({ id: session.couple_id });
          return {
            ...session,
            couple: couples[0] || null
          };
        })
      );
      
      return enrichedSessions.sort((a, b) => 
        new Date(b.scheduled_at) - new Date(a.scheduled_at)
      );
    },
    enabled: !!coach?.id
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ['coachReviews', coach?.id],
    queryFn: async () => {
      return await base44.entities.CoachReview.filter({ 
        coach_id: coach.id,
        visible: true
      });
    },
    enabled: !!coach?.id
  });

  if (!coach) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-blue-600">
          <Award className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const upcomingSessions = sessions.filter(s => 
    s.status === "scheduled" && new Date(s.scheduled_at) > new Date()
  );
  
  const completedSessions = sessions.filter(s => s.status === "completed");
  
  const totalEarnings = sessions
    .filter(s => s.session_type !== "free_intro" && s.status === "completed")
    .reduce((sum, s) => sum + (coach.price_chat_session || 0), 0);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Кабинет коуча</h1>
          <p className="text-gray-600 mt-1">
            Добро пожаловать, {coach.display_name}
          </p>
        </div>
        <Badge className="bg-green-100 text-green-700 text-lg px-4 py-2">
          <Award className="w-5 h-5 mr-2" />
          Верифицирован
        </Badge>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-none shadow-lg">
          <CardContent className="p-6 text-center">
            <div className="w-12 h-12 mx-auto mb-3 bg-blue-100 rounded-full flex items-center justify-center">
              <Calendar className="w-6 h-6 text-blue-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">{upcomingSessions.length}</p>
            <p className="text-sm text-gray-600">Предстоящих сессий</p>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6 text-center">
            <div className="w-12 h-12 mx-auto mb-3 bg-green-100 rounded-full flex items-center justify-center">
              <Users className="w-6 h-6 text-green-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">{coach.sessions_completed || 0}</p>
            <p className="text-sm text-gray-600">Сессий проведено</p>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6 text-center">
            <div className="w-12 h-12 mx-auto mb-3 bg-yellow-100 rounded-full flex items-center justify-center">
              <Star className="w-6 h-6 text-yellow-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">{coach.rating?.toFixed(1) || "5.0"}</p>
            <p className="text-sm text-gray-600">Средний рейтинг</p>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6 text-center">
            <div className="w-12 h-12 mx-auto mb-3 bg-purple-100 rounded-full flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-purple-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">{totalEarnings.toLocaleString()}</p>
            <p className="text-sm text-gray-600">Заработано (₽)</p>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Sessions */}
      {upcomingSessions.length > 0 && (
        <Card className="border-none shadow-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-500" />
              Предстоящие сессии
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcomingSessions.map((session, index) => (
              <motion.div
                key={session.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg">
                  <div className="flex-1">
                    <h3 className="font-semibold">{session.couple?.couple_name || "Пара"}</h3>
                    <p className="text-sm text-gray-600">
                      {format(new Date(session.scheduled_at), "d MMMM yyyy, HH:mm", { locale: ru })}
                    </p>
                    <Badge variant="secondary" className="mt-1">
                      {session.channel === "chat" ? "Чат" : "Видео"}
                    </Badge>
                  </div>
                  <Button
                    size="sm"
                    className="bg-blue-500 hover:bg-blue-600"
                  >
                    Начать сессию
                  </Button>
                </div>
              </motion.div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Recent Reviews */}
      {reviews.length > 0 && (
        <Card className="border-none shadow-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Star className="w-5 h-5 text-yellow-500" />
              Отзывы
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {reviews.slice(0, 5).map((review) => (
              <div key={review.id} className="p-4 bg-yellow-50 rounded-lg">
                <div className="flex items-center gap-1 mb-2">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < review.rating
                          ? "text-yellow-500 fill-yellow-500"
                          : "text-gray-300"
                      }`}
                    />
                  ))}
                </div>
                {review.text && (
                  <p className="text-sm text-gray-700 italic">"{review.text}"</p>
                )}
                <p className="text-xs text-gray-500 mt-2">
                  {new Date(review.created_date).toLocaleDateString('ru-RU')}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {upcomingSessions.length === 0 && completedSessions.length === 0 && (
        <Card className="border-none shadow-xl p-12 text-center">
          <TrendingUp className="w-16 h-16 mx-auto mb-4 text-blue-500" />
          <h2 className="text-2xl font-bold mb-2">Пока нет сессий</h2>
          <p className="text-gray-600">
            Пары, которым нужна помощь, увидят ваш профиль и смогут забронировать сессию
          </p>
        </Card>
      )}
    </div>
  );
}