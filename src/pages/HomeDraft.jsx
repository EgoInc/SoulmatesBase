import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Home, Plus, Check, Gift, Shuffle, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TASK_CATEGORIES = [
  { value: "cleaning", label: "Уборка", icon: "🧹" },
  { value: "cooking", label: "Готовка", icon: "🍳" },
  { value: "shopping", label: "Покупки", icon: "🛒" },
  { value: "bills", label: "Счета", icon: "💳" },
  { value: "pets", label: "Питомцы", icon: "🐾" },
  { value: "other", label: "Другое", icon: "📌" }
];

const FREQUENCY_OPTIONS = [
  { value: "once", label: "Один раз" },
  { value: "daily", label: "Ежедневно" },
  { value: "weekly", label: "Еженедельно" },
  { value: "monthly", label: "Ежемесячно" }
];

export default function HomeDraft() {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const [draftMode, setDraftMode] = useState(false);
  const [selectedTasks, setSelectedTasks] = useState([]);

  const [formData, setFormData] = useState({
    task_name: "",
    category: "other",
    frequency: "once"
  });

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);
      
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

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['homeTasks', couple?.id],
    queryFn: async () => {
      const allTasks = await base44.entities.HomeDraftTask.filter({ couple_id: couple.id });
      return allTasks.sort((a, b) => {
        if (a.status === "pending" && b.status !== "pending") return -1;
        if (a.status !== "pending" && b.status === "pending") return 1;
        return new Date(b.created_date) - new Date(a.created_date);
      });
    },
    enabled: !!couple?.id
  });

  const createTaskMutation = useMutation({
    mutationFn: async (taskData) => {
      const categoryInfo = TASK_CATEGORIES.find(c => c.value === taskData.category);
      
      return await base44.entities.HomeDraftTask.create({
        ...taskData,
        couple_id: couple.id,
        task_icon: categoryInfo?.icon || "📌"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['homeTasks']);
      setShowDialog(false);
      setFormData({
        task_name: "",
        category: "other",
        frequency: "once"
      });
    }
  });

  const assignTaskMutation = useMutation({
    mutationFn: async ({ taskId, userId }) => {
      return await base44.entities.HomeDraftTask.update(taskId, {
        assigned_to_user: userId,
        status: "pending"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['homeTasks']);
    }
  });

  const completeTaskMutation = useMutation({
    mutationFn: async (taskId) => {
      const task = tasks.find(t => t.id === taskId);
      
      await base44.entities.HomeDraftTask.update(taskId, {
        status: "completed",
        completed_at: new Date().toISOString()
      });

      // Add to passport
      await base44.entities.LovePassportEntry.create({
        couple_id: couple.id,
        title: "Домашнее дело",
        description: `Выполнено: ${task.task_name}`,
        entry_date: new Date().toISOString().split('T')[0],
        type: "special",
        stamps: ["We did this together"]
      });

      // Award points
      const newPoints = (couple.love_points || 0) + 15;
      await base44.entities.Couple.update(couple.id, {
        love_points: newPoints
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['homeTasks']);
      queryClient.invalidateQueries(['couple']);
    }
  });

  const giftTaskMutation = useMutation({
    mutationFn: async ({ taskId, giftToUser }) => {
      const task = tasks.find(t => t.id === taskId);
      
      await base44.entities.HomeDraftTask.update(taskId, {
        assigned_to_user: giftToUser,
        status: "gifted",
        gifted_to: giftToUser
      });

      // Add kindness action
      await base44.entities.KindnessAction.create({
        couple_id: couple.id,
        created_for_user: task.assigned_to_user,
        task_text: `Взял(а) на себя: ${task.task_name}`,
        task_type: "gesture",
        completed: true,
        completed_at: new Date().toISOString(),
        delivered: true
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['homeTasks']);
    }
  });

  const handleDraft = () => {
    const pendingTasks = tasks.filter(t => !t.assigned_to_user);
    setSelectedTasks(pendingTasks);
    setDraftMode(true);
  };

  const handleDraftPick = (task) => {
    assignTaskMutation.mutate({
      taskId: task.id,
      userId: userProfile.user_id
    });
    setSelectedTasks(prev => prev.filter(t => t.id !== task.id));
    
    if (selectedTasks.length === 1) {
      setDraftMode(false);
    }
  };

  const handleShuffle = () => {
    const shuffled = [...selectedTasks].sort(() => Math.random() - 0.5);
    setSelectedTasks(shuffled);
  };

  const getCategoryInfo = (category) => {
    return TASK_CATEGORIES.find(c => c.value === category) || TASK_CATEGORIES[TASK_CATEGORIES.length - 1];
  };

  const getPartnerUserId = () => {
    if (!couple || !userProfile) return null;
    return couple.user1_id === userProfile.user_id ? couple.user2_id : couple.user1_id;
  };

  if (isLoading || !couple) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <Home className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const myTasks = tasks.filter(t => t.assigned_to_user === userProfile?.user_id && t.status === "pending");
  const partnerTasks = tasks.filter(t => t.assigned_to_user === getPartnerUserId() && t.status === "pending");
  const unassignedTasks = tasks.filter(t => !t.assigned_to_user);
  const completedTasks = tasks.filter(t => t.status === "completed");

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Home className="w-8 h-8 text-indigo-500" />
            Home Draft
          </h1>
          <p className="text-gray-600 mt-1">
            Домашние дела как игра, без конфликтов
          </p>
        </div>
        
        <div className="flex gap-3">
          {unassignedTasks.length > 0 && (
            <Button
              onClick={handleDraft}
              className="bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600"
            >
              <Shuffle className="w-4 h-4 mr-2" />
              Начать драфт
            </Button>
          )}
          
          <Dialog open={showDialog} onOpenChange={setShowDialog}>
            <DialogTrigger asChild>
              <Button className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600">
                <Plus className="w-4 h-4 mr-2" />
                Добавить дело
              </Button>
            </DialogTrigger>
            
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Новое домашнее дело</DialogTitle>
              </DialogHeader>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Название</Label>
                  <Input
                    value={formData.task_name}
                    onChange={(e) => setFormData({ ...formData, task_name: e.target.value })}
                    placeholder="Например: Вынести мусор"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Категория</Label>
                  <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_CATEGORIES.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.icon} {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Частота</Label>
                  <Select value={formData.frequency} onValueChange={(value) => setFormData({ ...formData, frequency: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FREQUENCY_OPTIONS.map((freq) => (
                        <SelectItem key={freq.value} value={freq.value}>
                          {freq.label}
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
                    onClick={() => createTaskMutation.mutate(formData)}
                    disabled={!formData.task_name || createTaskMutation.isPending}
                    className="flex-1 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600"
                  >
                    Создать
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Draft Mode */}
      {draftMode && (
        <Card className="border-2 border-indigo-300 bg-indigo-50">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Shuffle className="w-5 h-5 text-indigo-600" />
                Режим драфта
              </CardTitle>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleShuffle}
                >
                  <Shuffle className="w-4 h-4 mr-2" />
                  Перемешать
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDraftMode(false);
                    setSelectedTasks([]);
                  }}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-4">
              <AnimatePresence>
                {selectedTasks.map((task, index) => {
                  const categoryInfo = getCategoryInfo(task.category);
                  
                  return (
                    <motion.div
                      key={task.id}
                      initial={{ opacity: 0, scale: 0.8, rotateY: -90 }}
                      animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                      exit={{ opacity: 0, scale: 0.8, rotateY: 90 }}
                      transition={{ delay: index * 0.1 }}
                      className="cursor-pointer"
                      onClick={() => handleDraftPick(task)}
                    >
                      <Card className="border-2 border-dashed border-indigo-300 hover:border-indigo-500 hover:shadow-lg transition-all h-full">
                        <CardContent className="p-6 text-center">
                          <div className="text-5xl mb-3">{task.task_icon}</div>
                          <h3 className="font-semibold mb-2">{task.task_name}</h3>
                          <Badge variant="secondary" className="capitalize">
                            {categoryInfo.label}
                          </Badge>
                          <p className="text-xs text-gray-500 mt-2">Нажмите, чтобы выбрать</p>
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </CardContent>
        </Card>
      )}

      {/* My Tasks */}
      {myTasks.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Мои дела</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {myTasks.map((task) => {
              const categoryInfo = getCategoryInfo(task.category);
              
              return (
                <Card key={task.id} className="border-none shadow-lg">
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      <div className="text-4xl">{task.task_icon}</div>
                      <div className="flex-1">
                        <h3 className="font-semibold mb-2">{task.task_name}</h3>
                        <div className="flex gap-2 mb-3">
                          <Badge variant="secondary" className="capitalize">
                            {categoryInfo.label}
                          </Badge>
                          <Badge variant="outline">
                            {FREQUENCY_OPTIONS.find(f => f.value === task.frequency)?.label}
                          </Badge>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => completeTaskMutation.mutate(task.id)}
                            disabled={completeTaskMutation.isPending}
                            className="bg-green-500 hover:bg-green-600"
                          >
                            <Check className="w-4 h-4 mr-2" />
                            Готово
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => giftTaskMutation.mutate({ 
                              taskId: task.id, 
                              giftToUser: getPartnerUserId() 
                            })}
                            className="border-pink-200 text-pink-600 hover:bg-pink-50"
                          >
                            <Gift className="w-4 h-4 mr-2" />
                            Подарить
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Partner Tasks */}
      {partnerTasks.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Дела партнера</h2>
          <div className="grid md:grid-cols-3 gap-4">
            {partnerTasks.map((task) => (
              <Card key={task.id} className="border-none shadow-md bg-gray-50">
                <CardContent className="p-4 text-center">
                  <div className="text-3xl mb-2">{task.task_icon}</div>
                  <p className="font-semibold text-sm">{task.task_name}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Completed */}
      {completedTasks.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-600">Выполненные дела</h2>
          <div className="grid md:grid-cols-4 gap-3">
            {completedTasks.slice(0, 8).map((task) => (
              <Card key={task.id} className="border-none shadow-sm bg-green-50">
                <CardContent className="p-3 text-center">
                  <div className="text-2xl mb-1">{task.task_icon}</div>
                  <p className="text-xs font-medium">{task.task_name}</p>
                  <Check className="w-4 h-4 text-green-600 mx-auto mt-1" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tasks.length === 0 && (
        <Card className="border-none shadow-xl p-12 text-center">
          <Home className="w-16 h-16 mx-auto mb-4 text-indigo-500" />
          <h2 className="text-2xl font-bold mb-2">Начните игру в домашние дела</h2>
          <p className="text-gray-600 mb-4">
            Создавайте задачи и распределяйте их через драфт - без споров и с удовольствием!
          </p>
        </Card>
      )}
    </div>
  );
}