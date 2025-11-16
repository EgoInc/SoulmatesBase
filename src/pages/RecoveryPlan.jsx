import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CheckCircle, Circle, Heart, ArrowLeft, Trophy } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function RecoveryPlan() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const planId = urlParams.get('planId');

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

  const { data: plan, isLoading } = useQuery({
    queryKey: ['recoveryPlan', planId],
    queryFn: async () => {
      const plans = await base44.entities.RecoveryPlan.filter({ id: planId });
      if (plans.length === 0) return null;
      
      const planData = plans[0];
      const coaches = await base44.entities.Coach.filter({ id: planData.coach_id });
      
      return {
        ...planData,
        coach: coaches[0] || null
      };
    },
    enabled: !!planId
  });

  const toggleStepMutation = useMutation({
    mutationFn: async ({ stepIndex, completed }) => {
      const updatedSteps = [...plan.steps];
      updatedSteps[stepIndex] = {
        ...updatedSteps[stepIndex],
        completed,
        completed_at: completed ? new Date().toISOString() : null
      };

      const allCompleted = updatedSteps.every(s => s.completed);
      
      await base44.entities.RecoveryPlan.update(planId, {
        steps: updatedSteps,
        status: allCompleted ? "completed" : "active",
        completed_at: allCompleted ? new Date().toISOString() : null
      });

      // Award points if plan completed
      if (allCompleted && couple) {
        const newPoints = (couple.love_points || 0) + 200;
        await base44.entities.Couple.update(couple.id, {
          love_points: newPoints
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['recoveryPlan', planId]);
      queryClient.invalidateQueries(['couple']);
    }
  });

  const handleToggleStep = (stepIndex) => {
    const step = plan.steps[stepIndex];
    toggleStepMutation.mutate({
      stepIndex,
      completed: !step.completed
    });
  };

  const getProgress = () => {
    if (!plan?.steps || plan.steps.length === 0) return 0;
    const completedCount = plan.steps.filter(s => s.completed).length;
    return (completedCount / plan.steps.length) * 100;
  };

  if (isLoading || !plan) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Heart className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const progress = getProgress();
  const completedSteps = plan.steps.filter(s => s.completed).length;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(createPageUrl("CoachingSessions"))}
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{plan.title}</h1>
          <p className="text-gray-600">План восстановления отношений</p>
        </div>
        {plan.status === "completed" && (
          <Badge className="bg-green-500 text-white text-lg px-4 py-2">
            <Trophy className="w-5 h-5 mr-2" />
            Завершен
          </Badge>
        )}
      </div>

      {/* Coach Info */}
      {plan.coach && (
        <Card className="border-none shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              {plan.coach.photo ? (
                <img
                  src={plan.coach.photo}
                  alt={plan.coach.display_name}
                  className="w-12 h-12 rounded-full object-cover"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-pink-200 to-purple-200 flex items-center justify-center">
                  <Heart className="w-6 h-6 text-pink-500" />
                </div>
              )}
              <div>
                <p className="text-sm text-gray-600">Ваш коуч</p>
                <p className="font-semibold">{plan.coach.display_name}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Progress Card */}
      <Card className="border-none shadow-xl overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-green-400 to-emerald-500" style={{ width: `${progress}%` }} />
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-2xl font-bold">Прогресс</h2>
              <p className="text-gray-600">
                {completedSteps} из {plan.steps.length} шагов завершено
              </p>
            </div>
            <div className="text-4xl font-bold text-green-600">
              {Math.round(progress)}%
            </div>
          </div>
          <Progress value={progress} className="h-3" />
        </CardContent>
      </Card>

      {/* Description */}
      {plan.description && (
        <Card className="border-none shadow-lg bg-blue-50">
          <CardContent className="p-6">
            <p className="text-gray-700">{plan.description}</p>
          </CardContent>
        </Card>
      )}

      {/* Steps */}
      <Card className="border-none shadow-xl">
        <CardHeader>
          <CardTitle>Шаги восстановления</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {plan.steps.map((step, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${
                step.completed
                  ? "bg-green-50 border-green-200"
                  : "bg-white border-gray-200 hover:border-pink-300"
              }`}
              onClick={() => handleToggleStep(index)}
            >
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 mt-1">
                  {step.completed ? (
                    <CheckCircle className="w-8 h-8 text-green-600 fill-green-100" />
                  ) : (
                    <Circle className="w-8 h-8 text-gray-400" />
                  )}
                </div>
                
                <div className="flex-1">
                  <h3 className={`text-lg font-semibold mb-2 ${
                    step.completed ? "text-green-900 line-through" : "text-gray-900"
                  }`}>
                    {step.title}
                  </h3>
                  
                  {step.description && (
                    <p className={`text-sm ${
                      step.completed ? "text-green-700" : "text-gray-600"
                    }`}>
                      {step.description}
                    </p>
                  )}
                  
                  {step.completed && step.completed_at && (
                    <p className="text-xs text-green-600 mt-2">
                      ✓ Завершено {new Date(step.completed_at).toLocaleDateString('ru-RU')}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </CardContent>
      </Card>

      {/* Completion Message */}
      {plan.status === "completed" && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card className="border-2 border-green-300 bg-gradient-to-r from-green-50 to-emerald-50">
            <CardContent className="p-6 text-center">
              <Trophy className="w-16 h-16 mx-auto mb-4 text-green-600" />
              <h2 className="text-2xl font-bold text-green-900 mb-2">
                🎉 План завершен!
              </h2>
              <p className="text-green-700 mb-4">
                Поздравляем! Вы прошли все шаги плана восстановления. Продолжайте работать над отношениями!
              </p>
              <Badge className="bg-green-500 text-white text-lg px-6 py-2">
                +200 очков любви
              </Badge>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => navigate(createPageUrl("CoachingSessions"))}
        >
          Вернуться к сессиям
        </Button>
        <Button
          className="flex-1 bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
          onClick={() => navigate(createPageUrl("CoupleProfile"))}
        >
          К профилю пары
        </Button>
      </div>
    </div>
  );
}