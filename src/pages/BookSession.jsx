import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar, Clock, MessageSquare, Video, ArrowLeft, Check, Star } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { motion } from "framer-motion";

const TIME_SLOTS = [
  "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", 
  "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"
];

export default function BookSession() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const coachId = urlParams.get('coachId');
  const channel = urlParams.get('channel');

  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    loadUserData();
    setDefaultDate();
  }, []);

  const setDefaultDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setSelectedDate(tomorrow.toISOString().split('T')[0]);
  };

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

  const { data: coach, isLoading } = useQuery({
    queryKey: ['coach', coachId],
    queryFn: async () => {
      const coaches = await base44.entities.Coach.filter({ id: coachId });
      return coaches[0] || null;
    },
    enabled: !!coachId
  });

  const bookSessionMutation = useMutation({
    mutationFn: async () => {
      const scheduledAt = new Date(`${selectedDate}T${selectedTime}`);
      
      // Create session
      const session = await base44.entities.CoachingSession.create({
        couple_id: couple.id,
        coach_id: coachId,
        session_type: "free_intro",
        channel: channel,
        scheduled_at: scheduledAt.toISOString(),
        status: "scheduled"
      });

      // Create free order
      await base44.entities.CoachOrder.create({
        couple_id: couple.id,
        coach_id: coachId,
        session_id: session.id,
        type: "free_intro",
        amount: 0,
        status: "paid"
      });

      // Update couple status
      await base44.entities.Couple.update(couple.id, {
        relationship_status: "coaching_in_progress"
      });

      return session;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['couple']);
      navigate(createPageUrl("CoachingSessions"));
    }
  });

  const handleBooking = () => {
    if (!selectedDate || !selectedTime) {
      alert("Пожалуйста, выберите дату и время");
      return;
    }
    bookSessionMutation.mutate();
  };

  if (isLoading || !coach) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Calendar className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(createPageUrl("CoachPicker"))}
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Бронирование сессии</h1>
          <p className="text-gray-600">Бесплатная консультация с коучем</p>
        </div>
      </div>

      {/* Coach Info */}
      <Card className="border-none shadow-xl">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            {coach.photo ? (
              <img
                src={coach.photo}
                alt={coach.display_name}
                className="w-24 h-24 rounded-full object-cover border-4 border-pink-100"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center border-4 border-pink-100">
                <Star className="w-12 h-12 text-pink-500" />
              </div>
            )}

            <div className="flex-1">
              <h2 className="text-2xl font-bold mb-2">{coach.display_name}</h2>
              <div className="flex items-center gap-2 mb-3">
                <div className="flex items-center gap-1">
                  <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                  <span className="font-semibold">{coach.rating?.toFixed(1) || "5.0"}</span>
                </div>
                <span className="text-sm text-gray-500">({coach.reviews_count || 0} отзывов)</span>
                <Badge className="bg-green-100 text-green-700 ml-2">
                  {coach.sessions_completed || 0} сессий
                </Badge>
              </div>
              {coach.bio && <p className="text-gray-700 text-sm">{coach.bio}</p>}
            </div>

            <div className="text-center">
              {channel === "chat" ? (
                <MessageSquare className="w-12 h-12 text-blue-500 mx-auto mb-2" />
              ) : (
                <Video className="w-12 h-12 text-purple-500 mx-auto mb-2" />
              )}
              <Badge className="bg-green-500 text-white">
                БЕСПЛАТНО
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Booking Form */}
      <Card className="border-none shadow-xl">
        <CardHeader>
          <CardTitle>Выберите дату и время</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Date Selection */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Дата сессии
            </Label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pink-500 focus:border-transparent"
            />
          </div>

          {/* Time Selection */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Время сессии
            </Label>
            <div className="grid grid-cols-4 gap-3">
              {TIME_SLOTS.map((time) => (
                <motion.button
                  key={time}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setSelectedTime(time)}
                  className={`py-3 rounded-lg font-medium transition-all ${
                    selectedTime === time
                      ? "bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow-lg"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {time}
                </motion.button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label>Что вы хотите обсудить? (опционально)</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Опишите вашу ситуацию..."
              rows={4}
            />
          </div>

          {/* Summary */}
          {selectedDate && selectedTime && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-6"
            >
              <div className="flex items-center gap-3 mb-4">
                <Check className="w-8 h-8 text-green-600" />
                <div>
                  <h3 className="font-semibold text-green-900 text-lg">Ваша сессия</h3>
                  <p className="text-green-700 text-sm">Первая консультация бесплатно</p>
                </div>
              </div>
              
              <div className="grid md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-600 mb-1">Коуч</p>
                  <p className="font-semibold text-gray-900">{coach.display_name}</p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Формат</p>
                  <p className="font-semibold text-gray-900">
                    {channel === "chat" ? "Чат" : "Видео"}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Дата</p>
                  <p className="font-semibold text-gray-900">
                    {new Date(selectedDate).toLocaleDateString('ru-RU', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Время</p>
                  <p className="font-semibold text-gray-900">{selectedTime}</p>
                </div>
              </div>
            </motion.div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => navigate(createPageUrl("CoachPicker"))}
            >
              Назад
            </Button>
            <Button
              onClick={handleBooking}
              disabled={!selectedDate || !selectedTime || bookSessionMutation.isPending}
              className="flex-1 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700"
            >
              {bookSessionMutation.isPending ? "Бронирование..." : "Забронировать"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Info Card */}
      <Card className="border-none shadow-lg bg-blue-50">
        <CardContent className="p-6">
          <h3 className="font-semibold text-blue-900 mb-3">Как проходит сессия?</h3>
          <ul className="space-y-2 text-sm text-blue-700">
            <li className="flex items-start gap-2">
              <span className="font-bold">1.</span>
              <span>Вы получите уведомление за 24 часа и за 1 час до сессии</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold">2.</span>
              <span>В назначенное время откройте страницу "Сессии" и присоединитесь</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold">3.</span>
              <span>Коуч проведет консультацию и даст рекомендации</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold">4.</span>
              <span>После сессии вы можете продолжить работу с коучем или воспользоваться Recovery Plan</span>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}