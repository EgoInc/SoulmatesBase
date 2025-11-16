import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, MessageSquare, Video, Star, CheckCircle, XCircle, Heart } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format, isPast, isFuture, isToday } from "date-fns";
import { ru } from "date-fns/locale";

const STATUS_CONFIG = {
  scheduled: {
    label: "Запланирована",
    color: "bg-blue-100 text-blue-700",
    icon: Calendar
  },
  in_progress: {
    label: "В процессе",
    color: "bg-orange-100 text-orange-700",
    icon: Clock
  },
  completed: {
    label: "Завершена",
    color: "bg-green-100 text-green-700",
    icon: CheckCircle
  },
  cancelled: {
    label: "Отменена",
    color: "bg-red-100 text-red-700",
    icon: XCircle
  },
  no_show: {
    label: "Не пришли",
    color: "bg-gray-100 text-gray-700",
    icon: XCircle
  }
};

const OUTCOME_CONFIG = {
  recommend_continue: {
    label: "Рекомендовано продолжать отношения",
    color: "text-green-700",
    icon: "✅"
  },
  work_more: {
    label: "Рекомендовано работать дальше",
    color: "text-orange-700",
    icon: "⚠️"
  },
  break_ok: {
    label: "Разрыв обоснован",
    color: "text-red-700",
    icon: "❌"
  }
};

export default function CoachingSessions() {
  const navigate = useNavigate();
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);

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

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['coachingSessions', couple?.id],
    queryFn: async () => {
      const allSessions = await base44.entities.CoachingSession.filter({ 
        couple_id: couple.id 
      });
      
      const enrichedSessions = await Promise.all(
        allSessions.map(async (session) => {
          const coaches = await base44.entities.Coach.filter({ id: session.coach_id });
          return {
            ...session,
            coach: coaches[0] || null
          };
        })
      );
      
      return enrichedSessions.sort((a, b) => 
        new Date(b.scheduled_at) - new Date(a.scheduled_at)
      );
    },
    enabled: !!couple?.id
  });

  const { data: recoveryPlans = [] } = useQuery({
    queryKey: ['recoveryPlans', couple?.id],
    queryFn: async () => {
      return await base44.entities.RecoveryPlan.filter({ 
        couple_id: couple.id,
        status: "active"
      });
    },
    enabled: !!couple?.id
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const upcomingSessions = sessions.filter(s => 
    s.status === "scheduled" && isFuture(new Date(s.scheduled_at))
  );
  
  const pastSessions = sessions.filter(s => 
    s.status === "completed" || isPast(new Date(s.scheduled_at))
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Сессии с коучем</h1>
          <p className="text-gray-600 mt-1">
            {upcomingSessions.length} предстоящих • {pastSessions.length} завершено
          </p>
        </div>
        
        {couple?.relationship_status === "coaching_in_progress" && (
          <Badge className="bg-blue-100 text-blue-700 text-lg px-4 py-2">
            Идёт работа с коучем
          </Badge>
        )}
      </div>

      {/* Recovery Plans */}
      {recoveryPlans.length > 0 && (
        <Card className="border-2 border-green-300 bg-green-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-900">
              <CheckCircle className="w-6 h-6" />
              Активные планы восстановления
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recoveryPlans.map((plan) => (
              <div key={plan.id} className="bg-white rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold">{plan.title}</h3>
                  <Button
                    size="sm"
                    onClick={() => navigate(createPageUrl(`RecoveryPlan?planId=${plan.id}`))}
                    className="bg-green-500 hover:bg-green-600"
                  >
                    Открыть план
                  </Button>
                </div>
                {plan.description && (
                  <p className="text-sm text-gray-600">{plan.description}</p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Upcoming Sessions */}
      {upcomingSessions.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Предстоящие сессии</h2>
          <div className="grid gap-4">
            {upcomingSessions.map((session, index) => {
              const statusConfig = STATUS_CONFIG[session.status];
              const isSessionToday = isToday(new Date(session.scheduled_at));
              
              return (
                <motion.div
                  key={session.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className={`border-none shadow-xl ${isSessionToday ? "border-2 border-orange-300 bg-orange-50" : ""}`}>
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        {/* Coach Photo */}
                        {session.coach?.photo ? (
                          <img
                            src={session.coach.photo}
                            alt={session.coach.display_name}
                            className="w-20 h-20 rounded-full object-cover border-4 border-pink-100"
                          />
                        ) : (
                          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center border-4 border-pink-100">
                            <Star className="w-10 h-10 text-pink-500" />
                          </div>
                        )}

                        {/* Session Info */}
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="text-xl font-bold">
                              {session.coach?.display_name || "Коуч"}
                            </h3>
                            <Badge variant="secondary" className={statusConfig.color}>
                              {statusConfig.label}
                            </Badge>
                            {isSessionToday && (
                              <Badge className="bg-orange-500">СЕГОДНЯ</Badge>
                            )}
                          </div>

                          <div className="grid md:grid-cols-2 gap-3 text-sm">
                            <div className="flex items-center gap-2 text-gray-600">
                              <Calendar className="w-4 h-4" />
                              {format(new Date(session.scheduled_at), "d MMMM yyyy", { locale: ru })}
                            </div>
                            <div className="flex items-center gap-2 text-gray-600">
                              <Clock className="w-4 h-4" />
                              {format(new Date(session.scheduled_at), "HH:mm")}
                            </div>
                            <div className="flex items-center gap-2 text-gray-600">
                              {session.channel === "chat" ? (
                                <>
                                  <MessageSquare className="w-4 h-4" />
                                  <span>Чат</span>
                                </>
                              ) : (
                                <>
                                  <Video className="w-4 h-4" />
                                  <span>Видео</span>
                                </>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-gray-600">
                              <span className="font-semibold text-green-600">
                                {session.session_type === "free_intro" ? "Бесплатно" : "Платная сессия"}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Actions */}
                        {isSessionToday && (
                          <Button
                            size="lg"
                            className="bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600"
                          >
                            Присоединиться
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Past Sessions */}
      {pastSessions.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-600">История сессий</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {pastSessions.map((session) => {
              const statusConfig = STATUS_CONFIG[session.status];
              const outcomeConfig = session.outcome ? OUTCOME_CONFIG[session.outcome] : null;
              
              return (
                <Card key={session.id} className="border-none shadow-md">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3 mb-3">
                      {session.coach?.photo ? (
                        <img
                          src={session.coach.photo}
                          alt={session.coach.display_name}
                          className="w-12 h-12 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center">
                          <Star className="w-6 h-6 text-pink-500" />
                        </div>
                      )}
                      
                      <div className="flex-1">
                        <h3 className="font-semibold">{session.coach?.display_name}</h3>
                        <p className="text-sm text-gray-500">
                          {format(new Date(session.scheduled_at), "d MMM yyyy, HH:mm", { locale: ru })}
                        </p>
                      </div>

                      <Badge variant="secondary" className={statusConfig.color}>
                        {statusConfig.label}
                      </Badge>
                    </div>

                    {outcomeConfig && (
                      <div className={`text-sm font-medium ${outcomeConfig.color} mb-2`}>
                        {outcomeConfig.icon} {outcomeConfig.label}
                      </div>
                    )}

                    {session.couple_feedback && (
                      <p className="text-sm text-gray-600 mt-2 italic">
                        "{session.couple_feedback}"
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {sessions.length === 0 && (
        <Card className="border-none shadow-xl p-12 text-center">
          <Heart className="w-16 h-16 mx-auto mb-4 text-pink-500" />
          <h2 className="text-2xl font-bold mb-2">Пока нет сессий</h2>
          <p className="text-gray-600 mb-4">
            Забронируйте бесплатную консультацию с профессиональным коучем
          </p>
          <Button
            onClick={() => navigate(createPageUrl("CoachPicker"))}
            className="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
          >
            Выбрать коуча
          </Button>
        </Card>
      )}
    </div>
  );
}