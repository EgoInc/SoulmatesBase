import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Shield,
  Users,
  FileText,
  MessageSquare,
  Check,
  X,
  Eye,
  Ban,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  Filter,
  Send
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function ModeratorDashboard() {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [selectedReport, setSelectedReport] = useState(null);
  const [moderatorNotes, setModeratorNotes] = useState("");
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [ticketMessage, setTicketMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    checkModeratorAccess();
  }, []);

  const checkModeratorAccess = async () => {
    try {
      const user = await base44.auth.me();
      setCurrentUser(user);
      
      // Проверяем, является ли пользователь модератором
      if (user.role !== "admin" && user.role !== "moderator") {
        alert("У вас нет доступа к этой странице");
        window.location.href = "/";
        return;
      }
    } catch (error) {
      console.error("Error checking moderator access:", error);
      window.location.href = "/";
    }
  };

  // Queries
  const { data: coachApplications = [], isLoading: appsLoading } = useQuery({
    queryKey: ['coachApplications', statusFilter],
    queryFn: async () => {
      const apps = await base44.entities.CoachApplication.list();
      const filtered = statusFilter === "all" 
        ? apps 
        : apps.filter(app => app.status === statusFilter);
      
      // Обогащаем данными пользователя
      const enriched = await Promise.all(
        filtered.map(async (app) => {
          const userProfiles = await base44.entities.UserProfile.filter({ user_id: app.user_id });
          const profileDrafts = await base44.entities.CoachProfileDraft.filter({ user_id: app.user_id });
          const verifications = await base44.entities.CoachVerification.filter({ user_id: app.user_id });
          
          return {
            ...app,
            userProfile: userProfiles[0] || null,
            profileDraft: profileDrafts[0] || null,
            verification: verifications[0] || null
          };
        })
      );
      
      return enriched.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
    },
    enabled: !!currentUser
  });

  const { data: reports = [], isLoading: reportsLoading } = useQuery({
    queryKey: ['reports'],
    queryFn: async () => {
      const allReports = await base44.entities.Report.list();
      
      const enriched = await Promise.all(
        allReports.map(async (report) => {
          const reporterProfiles = await base44.entities.UserProfile.filter({ user_id: report.reporter_user_id });
          const reportedProfiles = await base44.entities.UserProfile.filter({ user_id: report.reported_user_id });
          
          return {
            ...report,
            reporter: reporterProfiles[0] || null,
            reported: reportedProfiles[0] || null
          };
        })
      );
      
      return enriched.sort((a, b) => {
        if (a.status === "pending" && b.status !== "pending") return -1;
        if (a.status !== "pending" && b.status === "pending") return 1;
        return new Date(b.created_date) - new Date(a.created_date);
      });
    },
    enabled: !!currentUser
  });

  const { data: supportTickets = [], isLoading: ticketsLoading } = useQuery({
    queryKey: ['supportTickets'],
    queryFn: async () => {
      const allTickets = await base44.entities.SupportTicket.list();
      
      const enriched = await Promise.all(
        allTickets.map(async (ticket) => {
          const userProfiles = await base44.entities.UserProfile.filter({ user_id: ticket.user_id });
          const messages = await base44.entities.TicketMessage.filter({ ticket_id: ticket.id });
          
          return {
            ...ticket,
            user: userProfiles[0] || null,
            messagesCount: messages.length
          };
        })
      );
      
      return enriched.sort((a, b) => {
        if (a.status === "open" && b.status !== "open") return -1;
        if (a.status !== "open" && b.status === "open") return 1;
        return new Date(b.created_date) - new Date(a.created_date);
      });
    },
    enabled: !!currentUser
  });

  const { data: ticketMessages = [] } = useQuery({
    queryKey: ['ticketMessages', selectedTicket?.id],
    queryFn: async () => {
      const messages = await base44.entities.TicketMessage.filter({ ticket_id: selectedTicket.id });
      return messages.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
    },
    enabled: !!selectedTicket
  });

  // Mutations
  const approveCoachMutation = useMutation({
    mutationFn: async (applicationId) => {
      const app = coachApplications.find(a => a.id === applicationId);
      
      await base44.entities.CoachApplication.update(applicationId, {
        status: "approved"
      });
      
      await base44.entities.UserProfile.update(app.userProfile.id, {
        account_type: "coach"
      });
      
      // Создаем профиль коуча
      const coachProfile = {
        user_id: app.user_id,
        display_name: app.userProfile.display_name,
        photo: app.userProfile.photos?.[0] || "",
        bio: app.profileDraft?.bio_short || "",
        specialties: app.profileDraft?.specialties || [],
        languages: app.profileDraft?.languages || [],
        certifications: app.profileDraft?.certificates || [],
        status: "approved",
        verified_at: new Date().toISOString()
      };
      
      await base44.entities.Coach.create(coachProfile);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['coachApplications']);
      setSelectedApplication(null);
      alert("Заявка одобрена!");
    }
  });

  const rejectCoachMutation = useMutation({
    mutationFn: async ({ applicationId, reason }) => {
      await base44.entities.CoachApplication.update(applicationId, {
        status: "rejected",
        rejection_reason: reason
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['coachApplications']);
      setSelectedApplication(null);
      setRejectionReason("");
      alert("Заявка отклонена");
    }
  });

  const updateReportMutation = useMutation({
    mutationFn: async ({ reportId, status, notes }) => {
      await base44.entities.Report.update(reportId, {
        status,
        moderator_notes: notes,
        reviewed_by: currentUser.id,
        reviewed_at: new Date().toISOString()
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['reports']);
      setSelectedReport(null);
      setModeratorNotes("");
    }
  });

  const deactivateUserMutation = useMutation({
    mutationFn: async (userId) => {
      const userProfiles = await base44.entities.UserProfile.filter({ user_id: userId });
      if (userProfiles.length > 0) {
        await base44.entities.UserProfile.update(userProfiles[0].id, {
          status: "deactivated"
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['reports']);
      alert("Пользователь деактивирован");
    }
  });

  const sendTicketMessageMutation = useMutation({
    mutationFn: async ({ ticketId, content }) => {
      await base44.entities.TicketMessage.create({
        ticket_id: ticketId,
        sender_id: currentUser.id,
        sender_type: "moderator",
        content
      });
      
      await base44.entities.SupportTicket.update(ticketId, {
        status: "in_progress",
        assigned_to: currentUser.id,
        last_message_at: new Date().toISOString()
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['ticketMessages']);
      queryClient.invalidateQueries(['supportTickets']);
      setTicketMessage("");
    }
  });

  const resolveTicketMutation = useMutation({
    mutationFn: async (ticketId) => {
      await base44.entities.SupportTicket.update(ticketId, {
        status: "resolved",
        resolved_at: new Date().toISOString()
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['supportTickets']);
      setSelectedTicket(null);
    }
  });

  const getStatusBadge = (status) => {
    const configs = {
      pending: { label: "Ожидает", color: "bg-yellow-100 text-yellow-700", icon: Clock },
      submitted_for_review: { label: "На модерации", color: "bg-blue-100 text-blue-700", icon: Clock },
      approved: { label: "Одобрено", color: "bg-green-100 text-green-700", icon: CheckCircle2 },
      rejected: { label: "Отклонено", color: "bg-red-100 text-red-700", icon: XCircle },
      open: { label: "Открыт", color: "bg-blue-100 text-blue-700", icon: Clock },
      in_progress: { label: "В работе", color: "bg-purple-100 text-purple-700", icon: Clock },
      resolved: { label: "Решен", color: "bg-green-100 text-green-700", icon: CheckCircle2 },
      reviewed: { label: "Рассмотрено", color: "bg-green-100 text-green-700", icon: CheckCircle2 }
    };
    
    const config = configs[status] || { label: status, color: "bg-gray-100 text-gray-700", icon: Clock };
    const Icon = config.icon;
    
    return (
      <Badge className={config.color}>
        <Icon className="w-3 h-3 mr-1" />
        {config.label}
      </Badge>
    );
  };

  if (!currentUser) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-purple-600">
          <Shield className="w-16 h-16 animate-bounce" />
        </div>
      </div>
    );
  }

  const pendingApps = coachApplications.filter(a => a.status === "submitted_for_review").length;
  const pendingReports = reports.filter(r => r.status === "pending").length;
  const openTickets = supportTickets.filter(t => t.status === "open").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Shield className="w-8 h-8 text-purple-600" />
            Панель модератора
          </h1>
          <p className="text-gray-600 mt-1">Добро пожаловать, {currentUser.full_name}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Заявки коучей</p>
                <p className="text-3xl font-bold text-blue-600">{pendingApps}</p>
              </div>
              <FileText className="w-12 h-12 text-blue-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Жалобы</p>
                <p className="text-3xl font-bold text-red-600">{pendingReports}</p>
              </div>
              <AlertTriangle className="w-12 h-12 text-red-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-none shadow-lg">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Открытые тикеты</p>
                <p className="text-3xl font-bold text-purple-600">{openTickets}</p>
              </div>
              <MessageSquare className="w-12 h-12 text-purple-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="coaches" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 max-w-2xl">
          <TabsTrigger value="coaches">
            Заявки коучей
            {pendingApps > 0 && (
              <Badge className="ml-2 bg-blue-500 text-white">{pendingApps}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="reports">
            Жалобы
            {pendingReports > 0 && (
              <Badge className="ml-2 bg-red-500 text-white">{pendingReports}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="support">
            Поддержка
            {openTickets > 0 && (
              <Badge className="ml-2 bg-purple-500 text-white">{openTickets}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Coach Applications Tab */}
        <TabsContent value="coaches" className="space-y-4">
          <div className="flex items-center gap-4">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все заявки</SelectItem>
                <SelectItem value="submitted_for_review">На модерации</SelectItem>
                <SelectItem value="approved">Одобренные</SelectItem>
                <SelectItem value="rejected">Отклоненные</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4">
            {coachApplications.map((app) => (
              <Card key={app.id} className="border-none shadow-lg hover:shadow-xl transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-4 flex-1">
                      {app.userProfile?.photos?.[0] && (
                        <img
                          src={app.userProfile.photos[0]}
                          alt={app.userProfile.display_name}
                          className="w-16 h-16 rounded-full object-cover"
                        />
                      )}
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg">{app.userProfile?.display_name}</h3>
                        <p className="text-sm text-gray-600">{app.userProfile?.user_id}</p>
                        <div className="flex gap-2 mt-2">
                          {getStatusBadge(app.status)}
                          {app.profileDraft?.specialties && (
                            <Badge variant="outline">{app.profileDraft.specialties.length} специализаций</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <Button
                      onClick={() => setSelectedApplication(app)}
                      variant="outline"
                      size="sm"
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      Просмотреть
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Reports Tab */}
        <TabsContent value="reports" className="space-y-4">
          <div className="grid gap-4">
            {reports.map((report) => (
              <Card key={report.id} className="border-none shadow-lg">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold">
                          {report.reporter?.display_name} → {report.reported?.display_name}
                        </h3>
                        {getStatusBadge(report.status)}
                      </div>
                      <p className="text-sm text-gray-600 mb-2">
                        <strong>Причина:</strong> {report.reason}
                      </p>
                      <p className="text-sm text-gray-700">{report.description}</p>
                    </div>
                    <Button
                      onClick={() => {
                        setSelectedReport(report);
                        setModeratorNotes(report.moderator_notes || "");
                      }}
                      variant="outline"
                      size="sm"
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      Рассмотреть
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Support Tickets Tab */}
        <TabsContent value="support" className="space-y-4">
          <div className="grid gap-4">
            {supportTickets.map((ticket) => (
              <Card key={ticket.id} className="border-none shadow-lg">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold">{ticket.subject}</h3>
                        {getStatusBadge(ticket.status)}
                        <Badge variant="outline">{ticket.category}</Badge>
                      </div>
                      <p className="text-sm text-gray-600 mb-1">
                        От: {ticket.user?.display_name}
                      </p>
                      <p className="text-sm text-gray-700 mb-2">{ticket.description}</p>
                      <p className="text-xs text-gray-500">
                        Сообщений: {ticket.messagesCount}
                      </p>
                    </div>
                    <Button
                      onClick={() => setSelectedTicket(ticket)}
                      variant="outline"
                      size="sm"
                    >
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Открыть
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Coach Application Dialog */}
      <Dialog open={!!selectedApplication} onOpenChange={() => setSelectedApplication(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Заявка коуча</DialogTitle>
          </DialogHeader>
          
          {selectedApplication && (
            <div className="space-y-6">
              {/* User Info */}
              <div className="flex items-start gap-4">
                {selectedApplication.userProfile?.photos?.[0] && (
                  <img
                    src={selectedApplication.userProfile.photos[0]}
                    alt={selectedApplication.userProfile.display_name}
                    className="w-24 h-24 rounded-full object-cover"
                  />
                )}
                <div>
                  <h3 className="text-xl font-semibold">{selectedApplication.userProfile?.display_name}</h3>
                  <p className="text-gray-600">{selectedApplication.userProfile?.location}</p>
                  {getStatusBadge(selectedApplication.status)}
                </div>
              </div>

              {/* Profile Draft */}
              {selectedApplication.profileDraft && (
                <div className="space-y-3">
                  <h4 className="font-semibold">Квалификация</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Специализации:</Label>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {selectedApplication.profileDraft.specialties?.map((spec, idx) => (
                          <Badge key={idx} variant="secondary">{spec}</Badge>
                        ))}
                      </div>
                    </div>
                    <div>
                      <Label>Языки:</Label>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {selectedApplication.profileDraft.languages?.map((lang, idx) => (
                          <Badge key={idx} variant="secondary">{lang}</Badge>
                        ))}
                      </div>
                    </div>
                    <div>
                      <Label>Опыт:</Label>
                      <p>{selectedApplication.profileDraft.experience_years} лет</p>
                    </div>
                  </div>
                  <div>
                    <Label>Био:</Label>
                    <p className="text-sm text-gray-700 mt-1">{selectedApplication.profileDraft.bio_short}</p>
                  </div>
                  {selectedApplication.profileDraft.certificates?.length > 0 && (
                    <div>
                      <Label>Сертификаты ({selectedApplication.profileDraft.certificates.length}):</Label>
                      <div className="grid grid-cols-3 gap-2 mt-2">
                        {selectedApplication.profileDraft.certificates.map((cert, idx) => (
                          <img key={idx} src={cert} alt={`Certificate ${idx + 1}`} className="w-full aspect-square object-cover rounded-lg" />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Verification */}
              {selectedApplication.verification && (
                <div className="space-y-3">
                  <h4 className="font-semibold">Верификация</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Документ:</Label>
                      <img 
                        src={selectedApplication.verification.id_doc_url} 
                        alt="ID Document" 
                        className="w-full aspect-video object-cover rounded-lg mt-2"
                      />
                    </div>
                    <div>
                      <Label>Селфи:</Label>
                      <img 
                        src={selectedApplication.verification.selfie_url} 
                        alt="Selfie" 
                        className="w-full aspect-video object-cover rounded-lg mt-2"
                      />
                    </div>
                  </div>
                </div>
              )}

              {selectedApplication.status === "submitted_for_review" && (
                <div className="space-y-3">
                  <Label>Причина отклонения (опционально)</Label>
                  <Textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Укажите причину, если отклоняете заявку..."
                    rows={3}
                  />
                </div>
              )}
            </div>
          )}
          
          <DialogFooter>
            {selectedApplication?.status === "submitted_for_review" && (
              <div className="flex gap-3 w-full">
                <Button
                  onClick={() => rejectCoachMutation.mutate({ 
                    applicationId: selectedApplication.id, 
                    reason: rejectionReason 
                  })}
                  disabled={rejectCoachMutation.isPending}
                  variant="outline"
                  className="flex-1 border-red-300 text-red-600"
                >
                  <X className="w-4 h-4 mr-2" />
                  Отклонить
                </Button>
                <Button
                  onClick={() => approveCoachMutation.mutate(selectedApplication.id)}
                  disabled={approveCoachMutation.isPending}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  <Check className="w-4 h-4 mr-2" />
                  Одобрить
                </Button>
              </div>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Report Dialog */}
      <Dialog open={!!selectedReport} onOpenChange={() => setSelectedReport(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Рассмотрение жалобы</DialogTitle>
          </DialogHeader>
          
          {selectedReport && (
            <div className="space-y-4">
              <div>
                <Label>Жалобу подал:</Label>
                <p className="font-medium">{selectedReport.reporter?.display_name}</p>
              </div>
              <div>
                <Label>На пользователя:</Label>
                <p className="font-medium">{selectedReport.reported?.display_name}</p>
              </div>
              <div>
                <Label>Причина:</Label>
                <p>{selectedReport.reason}</p>
              </div>
              <div>
                <Label>Описание:</Label>
                <p className="text-sm text-gray-700">{selectedReport.description}</p>
              </div>
              
              <div className="space-y-2">
                <Label>Заметки модератора</Label>
                <Textarea
                  value={moderatorNotes}
                  onChange={(e) => setModeratorNotes(e.target.value)}
                  placeholder="Ваши заметки по этой жалобе..."
                  rows={3}
                />
              </div>
            </div>
          )}
          
          <DialogFooter>
            <div className="flex gap-2 w-full">
              <Button
                onClick={() => deactivateUserMutation.mutate(selectedReport.reported_user_id)}
                variant="outline"
                className="border-red-300 text-red-600"
              >
                <Ban className="w-4 h-4 mr-2" />
                Деактивировать
              </Button>
              <Button
                onClick={() => updateReportMutation.mutate({ 
                  reportId: selectedReport.id, 
                  status: "resolved",
                  notes: moderatorNotes
                })}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                <Check className="w-4 h-4 mr-2" />
                Решено
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Support Ticket Dialog */}
      <Dialog open={!!selectedTicket} onOpenChange={() => setSelectedTicket(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Тикет #{selectedTicket?.id?.slice(0, 8)}</DialogTitle>
          </DialogHeader>
          
          {selectedTicket && (
            <>
              <div className="flex-1 overflow-y-auto space-y-4 max-h-96">
                {ticketMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender_type === "moderator" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[70%] px-4 py-2 rounded-lg ${
                        msg.sender_type === "moderator"
                          ? "bg-purple-500 text-white"
                          : "bg-gray-100 text-gray-900"
                      }`}
                    >
                      <p className="text-sm">{msg.content}</p>
                      <p className={`text-xs mt-1 ${msg.sender_type === "moderator" ? "text-purple-100" : "text-gray-500"}`}>
                        {new Date(msg.created_date).toLocaleString('ru-RU')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="space-y-3 pt-4 border-t">
                <Textarea
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="Ваш ответ..."
                  rows={3}
                />
                <div className="flex gap-2">
                  <Button
                    onClick={() => sendTicketMessageMutation.mutate({ 
                      ticketId: selectedTicket.id, 
                      content: ticketMessage 
                    })}
                    disabled={!ticketMessage.trim() || sendTicketMessageMutation.isPending}
                    className="flex-1 bg-purple-600 hover:bg-purple-700"
                  >
                    <Send className="w-4 h-4 mr-2" />
                    Отправить
                  </Button>
                  <Button
                    onClick={() => resolveTicketMutation.mutate(selectedTicket.id)}
                    variant="outline"
                    className="border-green-300 text-green-600"
                  >
                    <Check className="w-4 h-4 mr-2" />
                    Решить
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}