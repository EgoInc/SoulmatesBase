import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Target, Plus, Camera, X, Heart, DollarSign, Users, Lock, Globe, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const VISIBILITY_OPTIONS = [
  { value: "private", label: "Только мы", icon: Lock, color: "text-gray-600" },
  { value: "friends", label: "Видно друзьям", icon: Users, color: "text-blue-600" },
  { value: "public", label: "Видно всем", icon: Globe, color: "text-green-600" }
];

export default function SharedGoals() {
  const queryClient = useQueryClient();
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [donationAmount, setDonationAmount] = useState("");
  const [donationMessage, setDonationMessage] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    image_url: "",
    target_amount: "",
    deadline: "",
    visibility: "private"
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
    queryKey: ['sharedGoals', couple?.id],
    queryFn: async () => {
      const allGoals = await base44.entities.SharedGoal.filter({ couple_id: couple.id });
      return allGoals.sort((a, b) => {
        if (a.status === "active" && b.status !== "active") return -1;
        if (a.status !== "active" && b.status === "active") return 1;
        return new Date(b.created_date) - new Date(a.created_date);
      });
    },
    enabled: !!couple?.id
  });

  const { data: donations = [] } = useQuery({
    queryKey: ['goalDonations', selectedGoal?.id],
    queryFn: async () => {
      return await base44.entities.GoalDonation.filter({ goal_id: selectedGoal.id });
    },
    enabled: !!selectedGoal?.id
  });

  const createGoalMutation = useMutation({
    mutationFn: async (goalData) => {
      return await base44.entities.SharedGoal.create({
        ...goalData,
        couple_id: couple.id,
        target_amount: parseFloat(goalData.target_amount)
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['sharedGoals']);
      setShowDialog(false);
      setFormData({
        title: "",
        description: "",
        image_url: "",
        target_amount: "",
        deadline: "",
        visibility: "private"
      });
    }
  });

  const addAmountMutation = useMutation({
    mutationFn: async ({ goalId, amount }) => {
      const goal = goals.find(g => g.id === goalId);
      const newAmount = goal.current_amount + parseFloat(amount);
      const isCompleted = newAmount >= goal.target_amount;
      
      await base44.entities.SharedGoal.update(goalId, {
        current_amount: newAmount,
        status: isCompleted ? "completed" : "active",
        completed_at: isCompleted ? new Date().toISOString() : null
      });

      // If completed, add stamp to passport
      if (isCompleted && couple) {
        await base44.entities.LovePassportEntry.create({
          couple_id: couple.id,
          title: `Мечта достигнута: ${goal.title}`,
          description: goal.description,
          entry_date: new Date().toISOString().split('T')[0],
          type: "special",
          photos: goal.image_url ? [goal.image_url] : [],
          stamps: ["Dream Completed"]
        });

        // Award points
        const newPoints = (couple.love_points || 0) + 500;
        await base44.entities.Couple.update(couple.id, {
          love_points: newPoints
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['sharedGoals']);
      queryClient.invalidateQueries(['couple']);
      queryClient.invalidateQueries(['lovePassportEntries']);
    }
  });

  const makeDonationMutation = useMutation({
    mutationFn: async ({ goalId, amount, message }) => {
      const goal = goals.find(g => g.id === goalId);
      
      // Create donation record
      await base44.entities.GoalDonation.create({
        goal_id: goalId,
        donor_user_id: userProfile.user_id,
        donor_couple_id: userProfile.couple_id,
        amount: parseFloat(amount),
        message: message
      });

      // Update goal amount
      const newAmount = goal.current_amount + parseFloat(amount);
      const isCompleted = newAmount >= goal.target_amount;
      
      await base44.entities.SharedGoal.update(goalId, {
        current_amount: newAmount,
        status: isCompleted ? "completed" : "active",
        completed_at: isCompleted ? new Date().toISOString() : null
      });

      // Add stamp for supporters
      await base44.entities.LovePassportEntry.create({
        couple_id: goal.couple_id,
        title: `Поддержка мечты: ${goal.title}`,
        description: `Друзья внесли вклад в вашу мечту`,
        entry_date: new Date().toISOString().split('T')[0],
        type: "special",
        stamps: ["Supported by Friends"]
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['sharedGoals']);
      queryClient.invalidateQueries(['goalDonations']);
      setDonationAmount("");
      setDonationMessage("");
      setSelectedGoal(null);
    }
  });

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData(prev => ({ ...prev, image_url: file_url }));
    } catch (error) {
      console.error("Error uploading photo:", error);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = () => {
    createGoalMutation.mutate(formData);
  };

  const getProgress = (goal) => {
    return Math.min(100, (goal.current_amount / goal.target_amount) * 100);
  };

  const getVisibilityInfo = (visibility) => {
    return VISIBILITY_OPTIONS.find(v => v.value === visibility) || VISIBILITY_OPTIONS[0];
  };

  if (isLoading || !couple) {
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
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Target className="w-8 h-8 text-purple-500" />
            Совместные мечты
          </h1>
          <p className="text-gray-600 mt-1">
            {activeGoals.length} активных • {completedGoals.length} достигнуто
          </p>
        </div>
        
        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600">
              <Plus className="w-4 h-4 mr-2" />
              Новая мечта
            </Button>
          </DialogTrigger>
          
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Создать совместную мечту</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Название мечты</Label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Например: Отпуск в Париже"
                />
              </div>

              <div className="space-y-2">
                <Label>Описание</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Расскажите о вашей мечте..."
                  rows={3}
                />
              </div>

              {/* Photo */}
              <div className="space-y-2">
                <Label>Фото мечты</Label>
                {formData.image_url ? (
                  <div className="relative">
                    <img
                      src={formData.image_url}
                      alt="Dream"
                      className="w-full aspect-video object-cover rounded-lg"
                    />
                    <button
                      onClick={() => setFormData({ ...formData, image_url: "" })}
                      className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-full hover:bg-red-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-gray-300 rounded-lg aspect-video flex items-center justify-center cursor-pointer hover:border-purple-400 transition-colors">
                    <div className="text-center">
                      <Camera className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm text-gray-500">Загрузить фото</p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                      disabled={uploadingPhoto}
                    />
                  </label>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Целевая сумма (₽)</Label>
                  <Input
                    type="number"
                    value={formData.target_amount}
                    onChange={(e) => setFormData({ ...formData, target_amount: e.target.value })}
                    placeholder="100000"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Дедлайн</Label>
                  <Input
                    type="date"
                    value={formData.deadline}
                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Видимость</Label>
                <Select value={formData.visibility} onValueChange={(value) => setFormData({ ...formData, visibility: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VISIBILITY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        <div className="flex items-center gap-2">
                          <option.icon className={`w-4 h-4 ${option.color}`} />
                          {option.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => setShowDialog(false)}
                  variant="outline"
                  className="flex-1"
                >
                  Отмена
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={!formData.title || !formData.target_amount || createGoalMutation.isPending}
                  className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                >
                  Создать
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Active Goals */}
      {activeGoals.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Активные мечты</h2>
          <div className="grid md:grid-cols-2 gap-6">
            <AnimatePresence>
              {activeGoals.map((goal, index) => {
                const progress = getProgress(goal);
                const visibilityInfo = getVisibilityInfo(goal.visibility);
                
                return (
                  <motion.div
                    key={goal.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card className="border-none shadow-xl hover:shadow-2xl transition-all overflow-hidden">
                      {goal.image_url && (
                        <div className="aspect-video relative">
                          <img
                            src={goal.image_url}
                            alt={goal.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute top-3 right-3">
                            <Badge className={`${visibilityInfo.color} bg-white/90 backdrop-blur`}>
                              <visibilityInfo.icon className="w-3 h-3 mr-1" />
                              {visibilityInfo.label}
                            </Badge>
                          </div>
                        </div>
                      )}
                      
                      <CardContent className="p-6 space-y-4">
                        <div>
                          <h3 className="text-xl font-bold mb-2">{goal.title}</h3>
                          {goal.description && (
                            <p className="text-gray-700 text-sm">{goal.description}</p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">Прогресс</span>
                            <span className="font-semibold">
                              {goal.current_amount?.toFixed(0) || 0} / {goal.target_amount?.toFixed(0)} ₽
                            </span>
                          </div>
                          <Progress value={progress} className="h-3" />
                          <p className="text-xs text-gray-500">
                            {progress.toFixed(0)}% достигнуто • Осталось {(goal.target_amount - goal.current_amount).toFixed(0)} ₽
                          </p>
                        </div>

                        {goal.deadline && (
                          <div className="text-sm text-gray-600">
                            ⏰ До {new Date(goal.deadline).toLocaleDateString('ru-RU')}
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            placeholder="Добавить сумму"
                            className="flex-1"
                            onKeyPress={(e) => {
                              if (e.key === 'Enter' && e.target.value) {
                                addAmountMutation.mutate({ goalId: goal.id, amount: e.target.value });
                                e.target.value = "";
                              }
                            }}
                          />
                          <Button
                            size="sm"
                            onClick={(e) => {
                              const input = e.target.closest('.flex').querySelector('input');
                              if (input.value) {
                                addAmountMutation.mutate({ goalId: goal.id, amount: input.value });
                                input.value = "";
                              }
                            }}
                            className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
                          >
                            <Plus className="w-4 h-4" />
                          </Button>
                        </div>

                        {goal.visibility !== "private" && (
                          <Button
                            onClick={() => setSelectedGoal(goal)}
                            variant="outline"
                            className="w-full border-purple-200 text-purple-600 hover:bg-purple-50"
                          >
                            <Heart className="w-4 h-4 mr-2" />
                            Поддержать мечту
                          </Button>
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
          <h2 className="text-xl font-semibold">Достигнутые мечты</h2>
          <div className="grid md:grid-cols-3 gap-4">
            {completedGoals.map((goal) => (
              <Card key={goal.id} className="border-none shadow-md bg-green-50">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <Check className="w-6 h-6 text-green-600 flex-shrink-0 mt-1" />
                    <div className="flex-1">
                      <h3 className="font-semibold mb-1">{goal.title}</h3>
                      <Badge className="bg-green-100 text-green-700">
                        Достигнуто {goal.completed_at ? new Date(goal.completed_at).toLocaleDateString('ru-RU') : ''}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {goals.length === 0 && (
        <Card className="border-none shadow-xl p-12 text-center">
          <Target className="w-16 h-16 mx-auto mb-4 text-purple-500" />
          <h2 className="text-2xl font-bold mb-2">Начните копить на мечту</h2>
          <p className="text-gray-600 mb-4">
            Создавайте совместные цели и достигайте их вместе!
          </p>
        </Card>
      )}

      {/* Donation Dialog */}
      <Dialog open={!!selectedGoal} onOpenChange={(open) => !open && setSelectedGoal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Поддержать мечту</DialogTitle>
          </DialogHeader>
          
          {selectedGoal && (
            <div className="space-y-4">
              <div className="bg-purple-50 rounded-lg p-4">
                <h3 className="font-semibold mb-1">{selectedGoal.title}</h3>
                <p className="text-sm text-gray-600">
                  {selectedGoal.current_amount} / {selectedGoal.target_amount} ₽
                </p>
              </div>

              <div className="space-y-2">
                <Label>Сумма (₽)</Label>
                <Input
                  type="number"
                  value={donationAmount}
                  onChange={(e) => setDonationAmount(e.target.value)}
                  placeholder="1000"
                />
              </div>

              <div className="space-y-2">
                <Label>Сообщение</Label>
                <Textarea
                  value={donationMessage}
                  onChange={(e) => setDonationMessage(e.target.value)}
                  placeholder="В отпуск от нас! 🔥"
                  rows={3}
                />
              </div>

              {donations.length > 0 && (
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-semibold mb-2 text-sm">Уже поддержали:</h4>
                  <div className="space-y-2">
                    {donations.slice(0, 3).map((donation, idx) => (
                      <div key={idx} className="text-sm">
                        <span className="font-medium">+{donation.amount} ₽</span>
                        {donation.message && <p className="text-gray-600 italic">"{donation.message}"</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  onClick={() => {
                    setSelectedGoal(null);
                    setDonationAmount("");
                    setDonationMessage("");
                  }}
                  variant="outline"
                  className="flex-1"
                >
                  Отмена
                </Button>
                <Button
                  onClick={() => {
                    if (donationAmount) {
                      makeDonationMutation.mutate({
                        goalId: selectedGoal.id,
                        amount: donationAmount,
                        message: donationMessage
                      });
                    }
                  }}
                  disabled={!donationAmount || makeDonationMutation.isPending}
                  className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                >
                  <DollarSign className="w-4 h-4 mr-2" />
                  Поддержать
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}