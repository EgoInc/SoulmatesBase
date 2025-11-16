
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Calendar as CalendarIcon, Plus, MapPin, Users, Heart, Clock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, isFuture, isPast, isToday } from "date-fns";
import { ru } from "date-fns/locale";

const EVENT_TYPES = [
  { value: "date", label: "Свидание", icon: "❤️", color: "bg-pink-100 text-pink-700" },
  { value: "double_date", label: "Встреча с друзьями", icon: "👥", color: "bg-purple-100 text-purple-700" },
  { value: "party", label: "Вечеринка", icon: "🎉", color: "bg-orange-100 text-orange-700" },
  { value: "trip", label: "Поездка", icon: "✈️", color: "bg-blue-100 text-blue-700" },
  { value: "activity", label: "Активность", icon: "🎯", color: "bg-green-100 text-green-700" },
  { value: "other", label: "Другое", icon: "📅", color: "bg-gray-100 text-gray-700" }
];

export default function Events() {
  const queryClient = useQueryClient();
  const [userProfile, setUserProfile] = useState(null);
  const [couple, setCouple] = useState(null);
  const [showDialog, setShowDialog] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    event_date: "",
    location: "",
    type: "date"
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

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events', couple?.id],
    queryFn: async () => {
      const allEvents = await base44.entities.Event.filter({ organizer_id: couple.id });
      return allEvents.sort((a, b) => new Date(a.event_date) - new Date(b.event_date));
    },
    enabled: !!couple?.id
  });

  const createEventMutation = useMutation({
    mutationFn: async (eventData) => {
      return await base44.entities.Event.create({
        ...eventData,
        organizer_id: couple.id,
        organizer_type: "couple",
        participants: [{ id: couple.id, type: "couple" }]
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['events']);
      setShowDialog(false);
      setFormData({
        title: "",
        description: "",
        event_date: "",
        location: "",
        type: "date"
      });
    }
  });

  const completeEventMutation = useMutation({
    mutationFn: async (eventId) => {
      // Award points for completing event
      if (couple) {
        const currentLovePoints = couple.love_points || 0;
        let newPoints = currentLovePoints + 50;
        
        await base44.entities.Couple.update(couple.id, {
          love_points: newPoints,
          last_activity_date: new Date().toISOString().split('T')[0]
        });
        
        // Check for event achievements
        // Fetch all events again to get the most current state, or rely on queryClient cache for status updates
        // For accurate achievement check, it's better to refetch or ensure the cache is up-to-date BEFORE this logic
        const currentEvents = queryClient.getQueryData(['events', couple.id]) || [];
        const completedEventsCount = currentEvents.filter(e => e.status === "completed").length;
        
        // This event will be completed, so add 1 to the count
        if (completedEventsCount + 1 === 10) {
          // Event planner achievement
          await base44.entities.Achievement.create({
            couple_id: couple.id,
            type: "event_planner",
            title: "Организатор событий",
            description: "Провели 10 совместных событий",
            icon: "📅",
            achieved_at: new Date().toISOString(),
            points_earned: 300
          });
          newPoints += 300; // Add achievement points to total
          await base44.entities.Couple.update(couple.id, {
            love_points: newPoints
          });
        }
      }
      
      return await base44.entities.Event.update(eventId, {
        status: "completed"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['events']);
      queryClient.invalidateQueries(['couple']);
      queryClient.invalidateQueries(['achievements']);
    }
  });

  const handleSubmit = () => {
    createEventMutation.mutate(formData);
  };

  const getEventTypeInfo = (type) => {
    return EVENT_TYPES.find(t => t.value === type) || EVENT_TYPES[EVENT_TYPES.length - 1];
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="animate-pulse text-pink-600">
          <CalendarIcon className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const upcomingEvents = events.filter(e => e.status === "planned" && isFuture(new Date(e.event_date)));
  const todayEvents = events.filter(e => e.status === "planned" && isToday(new Date(e.event_date)));
  const pastEvents = events.filter(e => e.status === "completed" || isPast(new Date(e.event_date)));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">События</h1>
          <p className="text-gray-600 mt-1">
            {upcomingEvents.length} предстоящих
          </p>
        </div>
        
        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600">
              <Plus className="w-4 h-4 mr-2" />
              Новое событие
            </Button>
          </DialogTrigger>
          
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Новое событие</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Название</Label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Например: Ужин в ресторане"
                />
              </div>

              <div className="space-y-2">
                <Label>Тип события</Label>
                <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EVENT_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.icon} {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Дата и время</Label>
                <Input
                  type="datetime-local"
                  value={formData.event_date}
                  onChange={(e) => setFormData({ ...formData, event_date: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label>Место</Label>
                <Input
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="Где будет событие"
                />
              </div>

              <div className="space-y-2">
                <Label>Описание</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Детали события..."
                  rows={3}
                />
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
                  disabled={!formData.title || !formData.event_date || createEventMutation.isPending}
                  className="flex-1 bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                >
                  Создать
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Today Events */}
      {todayEvents.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Clock className="w-5 h-5 text-orange-500" />
            Сегодня
          </h2>
          <div className="grid gap-4">
            {todayEvents.map((event) => {
              const typeInfo = getEventTypeInfo(event.type);
              
              return (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <Card className="border-2 border-orange-300 shadow-lg bg-orange-50">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3 flex-1">
                          <div className="text-3xl">{typeInfo.icon}</div>
                          <div className="flex-1">
                            <h3 className="text-xl font-semibold mb-2">{event.title}</h3>
                            <Badge variant="secondary" className={typeInfo.color}>
                              {typeInfo.label}
                            </Badge>
                            
                            {event.description && (
                              <p className="text-gray-700 mt-3">{event.description}</p>
                            )}
                            
                            <div className="flex flex-col gap-2 mt-3 text-sm text-gray-600">
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4" />
                                {format(new Date(event.event_date), "HH:mm", { locale: ru })}
                              </div>
                              {event.location && (
                                <div className="flex items-center gap-2">
                                  <MapPin className="w-4 h-4" />
                                  {event.location}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        
                        <Button
                          size="sm"
                          onClick={() => completeEventMutation.mutate(event.id)}
                          className="bg-green-500 hover:bg-green-600"
                        >
                          Завершить
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Upcoming Events */}
      {upcomingEvents.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Предстоящие события</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <AnimatePresence>
              {upcomingEvents.map((event, index) => {
                const typeInfo = getEventTypeInfo(event.type);
                
                return (
                  <motion.div
                    key={event.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card className="border-none shadow-lg hover:shadow-xl transition-shadow h-full">
                      <CardContent className="p-6">
                        <div className="flex items-start gap-3 mb-4">
                          <div className="text-3xl">{typeInfo.icon}</div>
                          <div className="flex-1">
                            <h3 className="text-lg font-semibold mb-1">{event.title}</h3>
                            <Badge variant="secondary" className={typeInfo.color}>
                              {typeInfo.label}
                            </Badge>
                          </div>
                        </div>

                        {event.description && (
                          <p className="text-gray-600 mb-4 text-sm">{event.description}</p>
                        )}

                        <div className="space-y-2 text-sm">
                          <div className="flex items-center gap-2 text-gray-600">
                            <CalendarIcon className="w-4 h-4" />
                            {format(new Date(event.event_date), "d MMMM yyyy, HH:mm", { locale: ru })}
                          </div>
                          
                          {event.location && (
                            <div className="flex items-center gap-2 text-gray-600">
                              <MapPin className="w-4 h-4" />
                              {event.location}
                            </div>
                          )}
                        </div>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => completeEventMutation.mutate(event.id)}
                          className="w-full mt-4"
                        >
                          Отметить как завершенное
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Past Events */}
      {pastEvents.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-500">Прошедшие события</h2>
          <div className="grid md:grid-cols-3 gap-4">
            {pastEvents.slice(0, 6).map((event) => {
              const typeInfo = getEventTypeInfo(event.type);
              
              return (
                <Card key={event.id} className="border-none shadow-md bg-gray-50">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-2 mb-2">
                      <div className="text-2xl">{typeInfo.icon}</div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-sm">{event.title}</h3>
                        <p className="text-xs text-gray-500 mt-1">
                          {format(new Date(event.event_date), "d MMM yyyy", { locale: ru })}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {events.length === 0 && (
        <Card className="border-none shadow-xl p-12 text-center">
          <CalendarIcon className="w-16 h-16 mx-auto mb-4 text-pink-500" />
          <h2 className="text-2xl font-bold mb-2">Планируйте события вместе</h2>
          <p className="text-gray-600 mb-4">
            Создавайте свидания, встречи с друзьями и запоминающиеся моменты!
          </p>
        </Card>
      )}
    </div>
  );
}
