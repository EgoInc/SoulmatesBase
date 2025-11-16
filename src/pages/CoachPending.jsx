import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clock, CheckCircle, XCircle, Heart } from "lucide-react";
import { motion } from "framer-motion";

export default function CoachPending() {
  const [coach, setCoach] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCoachStatus();
    
    // Проверяем статус каждые 30 секунд
    const interval = setInterval(loadCoachStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadCoachStatus = async () => {
    try {
      const user = await base44.auth.me();
      const profiles = await base44.entities.UserProfile.filter({ user_id: user.id });
      
      if (profiles.length > 0 && profiles[0].coach_id) {
        const coaches = await base44.entities.Coach.filter({ id: profiles[0].coach_id });
        if (coaches.length > 0) {
          setCoach(coaches[0]);
        }
      }
    } catch (error) {
      console.error("Error loading coach status:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-blue-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full"
      >
        <Card className="border-none shadow-2xl">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              {coach?.status === "pending" && (
                <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center">
                  <Clock className="w-10 h-10 text-yellow-600 animate-pulse" />
                </div>
              )}
              {coach?.status === "approved" && (
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                  <CheckCircle className="w-10 h-10 text-green-600" />
                </div>
              )}
              {coach?.status === "rejected" && (
                <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center">
                  <XCircle className="w-10 h-10 text-red-600" />
                </div>
              )}
            </div>
            
            <CardTitle className="text-3xl mb-2">
              {coach?.status === "pending" && "Заявка на проверке"}
              {coach?.status === "approved" && "Вы одобрены!"}
              {coach?.status === "rejected" && "Заявка отклонена"}
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-6">
            {coach?.status === "pending" && (
              <>
                <div className="text-center space-y-3">
                  <p className="text-gray-600">
                    Ваша заявка отправлена на проверку администратору
                  </p>
                  <div className="bg-blue-50 rounded-lg p-4 text-left">
                    <h4 className="font-semibold text-blue-900 mb-2">Что происходит сейчас:</h4>
                    <ul className="space-y-2 text-sm text-blue-700">
                      <li className="flex items-start gap-2">
                        <span>1.</span>
                        <span>Администратор проверяет ваши документы и квалификацию</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span>2.</span>
                        <span>Проверка занимает 3-5 рабочих дней</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span>3.</span>
                        <span>Вы получите уведомление на email о результате</span>
                      </li>
                    </ul>
                  </div>
                </div>

                <Button
                  onClick={() => base44.auth.logout()}
                  variant="outline"
                  className="w-full"
                >
                  Выйти
                </Button>
              </>
            )}

            {coach?.status === "approved" && (
              <>
                <div className="text-center space-y-3">
                  <p className="text-gray-600">
                    Поздравляем! Вы можете начать помогать парам
                  </p>
                  <div className="bg-green-50 rounded-lg p-4">
                    <p className="text-sm text-green-700">
                      Теперь вы видны в списке коучей и можете принимать запросы от пар
                    </p>
                  </div>
                </div>

                <Button
                  onClick={() => window.location.reload()}
                  className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Перейти в кабинет
                </Button>
              </>
            )}

            {coach?.status === "rejected" && (
              <>
                <div className="text-center space-y-3">
                  <p className="text-gray-600">
                    К сожалению, ваша заявка не была одобрена
                  </p>
                  <div className="bg-red-50 rounded-lg p-4">
                    <p className="text-sm text-red-700">
                      Возможные причины: недостаточная квалификация, неполные документы или несоответствие требованиям платформы
                    </p>
                  </div>
                </div>

                <Button
                  onClick={() => base44.auth.logout()}
                  variant="outline"
                  className="w-full"
                >
                  Выйти
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}