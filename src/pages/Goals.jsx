
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Target, Plus, Check, X, DollarSign, Calendar } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const GOAL_CATEGORIES = [
  { value: "travel", label: "Путешествие", icon: "✈️", color: "bg-blue-100 text-blue-700" },
  { value: "savings", label: "Накопления", icon: "💰", color: "bg-green-100 text-green-700" },
  { value: "wedding", label: "Свадьба", icon: "💍", color: "bg-pink-100 text-pink-700" },
  { value: "learning", label: "Обучение", icon: "📚", color: "bg-purple-100 text-purple-700" },
  { value: "fitness", label: "Фитнес", icon: "💪", color: "bg-orange-100 text-orange-700" },
  { value: "home", label: "Дом", icon: "🏠", color: "bg-indigo-100 text-indigo-700" },
  { value: "career", label: "Карьера", icon: "💼", color: "bg-gray-100 text-gray-700" },
  { value: "other", label: "Другое", icon: "🎯", color: "bg-gray-100 text-gray-700" }
];

export default function Goals() {
  const queryClient = useQueryClient();
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "other",
    target_amount: "",
    current_amount: "",
    target_date: ""
  });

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

  const { data: goals = [], isLoading } = useQuery({
    queryKey: ['goals', couple?.id],
    queryFn: async () => {
      const allGoals = await base44.entities.CoupleGoal.filter({ couple_id: couple.id });
      return allGoals.sort((a, b) => {
        if (a.status === "active" && b.status !== "active") return -1;
        if (a.status !== "active" && b.status === "active") return 1;
        return new Date(b.created_date) - new Date(a.created_date);
      });
    },
    enabled: !!couple?.id
  });

  const createGoalMutation = useMutation({
    mutationFn: async (goalData) => {
      if (editingGoal) {
        return await base44.entities.CoupleGoal.update(editingGoal.id, goalData);
      }
      return await base44.entities.CoupleGoal.create({
        ...goalData,
        couple_id: couple.id
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['goals']);
      setShowDialog(false);
      setEditingGoal(null);
      setFormData({
        title: "",
        description: "",
        category: "other",
        target_amount: "",
        current_amount: "",
        target_date: ""
      });
    }
  });

  const updateProgressMutation = useMutation({
    mutationFn: async ({ goalId, newAmount }) => {
      const goal = goals.find(g => g.id === goalId);
      const isCompleted = newAmount >= goal.target_amount;
      
      return await base44.entities.CoupleGoal.update(goalId, {
        current_amount: parseFloat(newAmount),
        status: isCompleted ? "completed" : "active",
        completed_at: isCompleted ? new Date().toISOString() : null
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['goals']);
    }
  });

  const completeGoalMutation = useMutation({
    mutationFn: async (goalId) => {
      const goal = goals.find(g => g.id === goalId);
      
      // Award points for completing goal
      if (couple) {
        let newPoints = (couple.love_points || 0) + 100; // Base points for completing any goal
        
        // Count completed goals *before* this one is marked as complete
        const previouslyCompletedGoalsCount = goals.filter(g => g.status === "completed").length;
        const currentCompletedGoalsCount = previouslyCompletedGoalsCount + 1; // Including the one being completed now

        if (currentCompletedGoalsCount === 1) {
          // First goal achievement
          await base44.entities.Achievement.create({
            couple_id: couple.id,
            type: "first_goal",
            title: "Первая цель",
            description: "Выполнили первую совместную цель",
            icon: "🎯",
            achieved_at: new Date().toISOString(),
            points_earned: 100
          });
          newPoints += 100; // Bonus points for achievement
        }
        
        if (currentCompletedGoalsCount === 10) {
          // Goals master achievement
          await base44.entities.Achievement.create({
            couple_id: couple.id,
            type: "goals_master",
            title: "Мастер целей",
            description: "Выполнили 10 совместных целей",
            icon: "🏆",
            achieved_at: new Date().toISOString(),
            points_earned: 500
          });
          newPoints += 500; // Bonus points for achievement
        }
        
        await base44.entities.Couple.update(couple.id, {
          love_points: newPoints
        });
      }
      
      return await base44.entities.CoupleGoal.update(goalId, {
        status: "completed",
        completed_at: new Date().toISOString()
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['goals']);
      queryClient.invalidateQueries(['couple']); // Invalidate couple to reflect love_points change
      queryClient.invalidateQueries(['achievements']); // Invalidate achievements to reflect new achievements
    }
  });

  const handleSubmit = () => {
    const goalData = {
      title: formData.title,
      description: formData.description,
      category: formData.category,
      target_amount: formData.target_amount ? parseFloat(formData.target_amount) : null,
      current_amount: formData.current_amount ? parseFloat(formData.current_amount) : 0,
      target_date: formData.target_date || null
    };
    
    createGoalMutation.mutate(goalData);
  };

  const handleEdit = (goal) => {
    setEditingGoal(goal);
    setFormData({
      title: goal.title,
      description: goal.description || "",
      category: goal.category,
      target_amount: goal.target_amount || "",
      current_amount: goal.current_amount || "",
      target_date: goal.target_date || ""
    });
    setShowDialog(true);
  };

  const getProgress = (goal) => {
    if (!goal.target_amount) return 0;
    return Math.min(100, (goal.current_amount / goal.target_amount) * 100);
  };

  const getCategoryInfo = (category) => {
    return GOAL_CATEGORIES.find(c => c.value === category) || GOAL_CATEGORIES[GOAL_CATEGORIES.length - 1];
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Target className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const activeGoals = goals.filter(g => g.status === "active");
  const completedGoals = goals.filter(g => g.status === "completed");

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Наши цели</h1>
          <p className="text-gray-600 mt-1">
            {activeGoals.length} активных • {completedGoals.length} выполнено
          </p>
        </div>
        
        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogTrigger asChild>
            <Button
              onClick={() => {
                setEditingGoal(null);
                setFormData({
                  title: "",
                  description: "",
                  category: "other",
                  target_amount: "",
                  current_amount: "",
                  target_date: ""
                });
              }}
              className="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
            >
              <Plus className="w-4 h-4 mr-2" />
              Новая цель
            </Button>
          </DialogTrigger>
          
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editingGoal ? "Редактировать цель" : "Новая цель"}</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Название</Label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Например: Отпуск на Бали"
                />
              </div>

              <div className="space-y-2">
                <Label>Категория</Label>
                <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GOAL_CATEGORIES.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.icon} {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Описание</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Детали цели..."
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Целевая сумма</Label>
                  <Input
                    type="number"
                    value={formData.target_amount}
                    onChange={(e) => setFormData({ ...formData, target_amount: e.target.value })}
                    placeholder="0"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Накоплено</Label>
                  <Input
                    type="number"
                    value={formData.current_amount}
                    onChange={(e) => setFormData({ ...formData, current_amount: e.target.value })}
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Целевая дата</Label>
                <Input
                  type="date"
                  value={formData.target_date}
                  onChange={(e) => setFormData({ ...formData, target_date: e.target.value })}
                />
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => {
                    setShowDialog(false);
                    setEditingGoal(null);
                  }}
                  variant="outline"
                  className="flex-1"
                >
                  Отмена
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={!formData.title || !formData.category || createGoalMutation.isPending}
                  className="flex-1 bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                >
                  {editingGoal ? "Сохранить" : "Создать"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Active Goals */}
      {activeGoals.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Активные цели</h2>
          <div className="grid gap-4">
            <AnimatePresence>
              {activeGoals.map((goal, index) => {
                const category = getCategoryInfo(goal.category);
                const progress = getProgress(goal);
                
                return (
                  <motion.div
                    key={goal.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card className="border-none shadow-lg hover:shadow-xl transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex items-start gap-3">
                            <div className="text-3xl">{category.icon}</div>
                            <div>
                              <h3 className="text-lg font-semibold">{goal.title}</h3>
                              <Badge variant="secondary" className={`${category.color} mt-1`}>
                                {category.label}
                              </Badge>
                            </div>
                          </div>
                          
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEdit(goal)}
                            >
                              Изменить
                            </Button>
                            {!goal.target_amount && (
                              <Button
                                size="sm"
                                onClick={() => completeGoalMutation.mutate(goal.id)}
                                className="bg-green-500 hover:bg-green-600"
                              >
                                <Check className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </div>

                        {goal.description && (
                          <p className="text-gray-600 mb-4">{goal.description}</p>
                        )}

                        {goal.target_amount && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-gray-600">Прогресс</span>
                              <span className="font-semibold">
                                {goal.current_amount?.toFixed(0) || 0} / {goal.target_amount?.toFixed(0)} ₽
                              </span>
                            </div>
                            <Progress value={progress} className="h-3" />
                            <div className="flex items-center gap-2">
                              <Input
                                type="number"
                                placeholder="Добавить сумму"
                                className="flex-1"
                                onKeyPress={(e) => {
                                  if (e.key === 'Enter' && e.target.value) {
                                    const newAmount = (goal.current_amount || 0) + parseFloat(e.target.value);
                                    updateProgressMutation.mutate({ goalId: goal.id, newAmount });
                                    e.target.value = "";
                                  }
                                }}
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  const input = e.target.closest('.flex').querySelector('input');
                                  if (input.value) {
                                    const newAmount = (goal.current_amount || 0) + parseFloat(input.value);
                                    updateProgressMutation.mutate({ goalId: goal.id, newAmount });
                                    input.value = "";
                                  }
                                }}
                              >
                                <Plus className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        )}

                        {goal.target_date && (
                          <div className="flex items-center gap-2 text-sm text-gray-600 mt-3">
                            <Calendar className="w-4 h-4" />
                            До {new Date(goal.target_date).toLocaleDateString('ru-RU')}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Completed Goals */}
      {completedGoals.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Выполненные цели</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {completedGoals.map((goal) => {
              const category = getCategoryInfo(goal.category);
              
              return (
                <Card key={goal.id} className="border-none shadow-md bg-green-50">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="text-2xl">{category.icon}</div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{goal.title}</h3>
                          <Check className="w-5 h-5 text-green-600" />
                        </div>
                        <Badge variant="secondary" className="bg-green-100 text-green-700">
                          Выполнено {goal.completed_at ? new Date(goal.completed_at).toLocaleDateString('ru-RU') : ''}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {goals.length === 0 && (
        <Card className="border-none shadow-xl p-12 text-center">
          <Target className="w-16 h-16 mx-auto mb-4 text-pink-500" />
          <h2 className="text-2xl font-bold mb-2">Начните ставить цели вместе</h2>
          <p className="text-gray-600 mb-4">
            Создавайте совместные цели и достигайте их вместе!
          </p>
        </Card>
      )}
    </div>
  );
}
