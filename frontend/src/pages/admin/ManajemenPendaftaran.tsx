import { useState, useEffect } from "react";
import { Search, Trash2, Loader2, Calendar, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface PendaftaranItem {
  id_penditem: number;
  id_daftar: number;
  nama_murid: string;
  email_murid: string;
  nama_guru: string;
  nama_mapel: string;
  jenjang: string | null;
  tingkat: number | null;
  hari_mengajar: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  jam_mulai_les: string;
  jam_selesai_les: string;
  status: "Mendatang" | "Selesai" | "Batal";
}

export default function ManajemenPendaftaran() {
  const [pendaftaranList, setPendaftaranList] = useState<PendaftaranItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PendaftaranItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchPendaftaran = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        "http://localhost:3000/api/admin/pendaftaran",
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Gagal mengambil data pendaftaran.");
      }

      const result = await response.json();
      setPendaftaranList(result.data || []);
    } catch (err) {
      console.error("Error fetching pendaftaran:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPendaftaran();
  }, []);

  const handleStatusChange = async (
    id_penditem: number,
    newStatus: "Mendatang" | "Selesai" | "Batal"
  ) => {
    setUpdatingId(id_penditem);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `http://localhost:3000/api/admin/pendaftaran/${id_penditem}/status`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: newStatus }),
        }
      );

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Gagal memperbarui status");
      }

      setPendaftaranList((prev) =>
        prev.map((item) =>
          item.id_penditem === id_penditem
            ? { ...item, status: newStatus }
            : item
        )
      );
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(
        `http://localhost:3000/api/admin/pendaftaran/${deleteTarget.id_penditem}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Gagal menghapus data");
      }

      setPendaftaranList((prev) =>
        prev.filter((item) => item.id_penditem !== deleteTarget.id_penditem)
      );
      setDeleteTarget(null);
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  const formatTanggal = (dateStr: string) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatJam = (timeStr: string) => {
    if (!timeStr) return "-";
    return timeStr.slice(0, 5);
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "Mendatang":
        return "bg-blue-100 text-blue-700 hover:bg-blue-100 border-none";
      case "Selesai":
        return "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-none";
      case "Batal":
        return "bg-red-100 text-red-700 hover:bg-red-100 border-none";
      default:
        return "";
    }
  };

  const filteredData = pendaftaranList.filter((item) => {
    const matchesSearch =
      item.nama_murid?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.nama_guru?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.nama_mapel?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "ALL" || item.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="p-8 mx-auto space-y-6">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Manajemen Pendaftaran
          </h1>
          <p className="text-muted-foreground mt-1">
            Pantau, perbarui status, dan kelola seluruh pendaftaran les murid.
          </p>
        </div>
      </div>

      {/* Toolbar: Pencarian & Filter Status */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Cari murid, guru, atau mapel..."
            className="pl-9 w-full"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="w-full sm:w-48">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Filter Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Status</SelectItem>
              <SelectItem value="Mendatang">Mendatang</SelectItem>
              <SelectItem value="Selesai">Selesai</SelectItem>
              <SelectItem value="Batal">Batal</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Tabel Section */}
      <div className="border rounded-lg bg-white overflow-hidden shadow-sm">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead className="w-[50px]">No</TableHead>
              <TableHead>Murid</TableHead>
              <TableHead>Guru Pengajar</TableHead>
              <TableHead>Mata Pelajaran</TableHead>
              <TableHead>Periode & Jadwal</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Kelola</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin mb-2" />
                    Memuat data pendaftaran...
                  </div>
                </TableCell>
              </TableRow>
            ) : filteredData.length > 0 ? (
              filteredData.map((item, index) => (
                <TableRow key={item.id_penditem}>
                  <TableCell className="font-medium text-slate-500">
                    {index + 1}
                  </TableCell>
                  <TableCell>
                    <div className="font-semibold text-slate-900">
                      {item.nama_murid}
                    </div>
                    <div className="text-xs text-slate-500">
                      {item.email_murid}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium text-slate-800">
                    {item.nama_guru}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-slate-900">
                      {item.nama_mapel}
                    </div>
                    {item.jenjang && (
                      <Badge variant="outline" className="mt-1 text-xs">
                        {item.jenjang} Kelas {item.tingkat}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-sm text-slate-700">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {formatTanggal(item.tanggal_mulai)} -{" "}
                        {formatTanggal(item.tanggal_selesai)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {item.hari_mengajar}, {formatJam(item.jam_mulai_les)} -{" "}
                        {formatJam(item.jam_selesai_les)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={getStatusBadgeClass(item.status)}>
                      {item.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Select
                        value={item.status}
                        disabled={updatingId === item.id_penditem}
                        onValueChange={(val) =>
                          handleStatusChange(
                            item.id_penditem,
                            val as "Mendatang" | "Selesai" | "Batal"
                          )
                        }
                      >
                        <SelectTrigger className="w-[130px] h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Mendatang">Mendatang</SelectItem>
                          <SelectItem value="Selesai">Selesai</SelectItem>
                          <SelectItem value="Batal">Batal</SelectItem>
                        </SelectContent>
                      </Select>

                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 cursor-pointer"
                        title="Hapus Pendaftaran"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="h-32 text-center text-muted-foreground"
                >
                  Tidak ada data pendaftaran yang ditemukan.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Dialog Konfirmasi Hapus */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus Data Pendaftaran</DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus pendaftaran kelas{" "}
              <span className="font-semibold text-slate-900">
                {deleteTarget?.nama_mapel}
              </span>{" "}
              untuk murid{" "}
              <span className="font-semibold text-slate-900">
                {deleteTarget?.nama_murid}
              </span>
              ? Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" className="cursor-pointer">
                Batalkan
              </Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeleting}
              className="cursor-pointer"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Menghapus...
                </>
              ) : (
                "Hapus"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}