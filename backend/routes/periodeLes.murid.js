const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middlewares/authMiddleware");
const router = express.Router();
// Dipasang di /api/murid

// post method untuk menyimmpan hasil pendaftaran kelas/les murid
router.post("/booking", verifyToken, async (req, res) => {
  const id_murid = req.user.id_user;
  const { jadwal_list, nama_mapel, tanggal_mulai, tanggal_selesai } = req.body;

  if (
    !jadwal_list ||
    jadwal_list.length === 0 ||
    !nama_mapel ||
    !tanggal_mulai ||
    !tanggal_selesai
  ) {
    return res
      .status(400)
      .json({ message: "Lengkapi semua data pendaftaran!" });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [mapelResult] = await connection.query(
      "SELECT id_mapel FROM mata_pelajaran WHERE nama = ?",
      [nama_mapel],
    );
    if (mapelResult.length === 0)
      throw new Error("Mata pelajaran tidak ditemukan.");
    const id_mapel = mapelResult[0].id_mapel;

    const [daftarResult] = await connection.query(
      "INSERT INTO pendaftaran (id_murid) VALUES (?)",
      [id_murid],
    );
    const id_daftar = daftarResult.insertId;
    for (const slot of jadwal_list) {
      await connection.query(
        `INSERT INTO pendaftaran_item (id_daftar, id_jadwal, id_mapel, tanggal_mulai, tanggal_selesai, jam_mulai_les, jam_selesai_les, status) 
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Mendatang')`,
        [
          id_daftar,
          slot.id_jadwal,
          id_mapel,
          tanggal_mulai,
          tanggal_selesai,
          slot.jamMulaiSpesifik,
          slot.jamAkhirSpesifik,
        ],
      );
    }

    await connection.commit();
    res.status(201).json({ message: "Berhasil menyimpan ke daftar booking!" });
  } catch (error) {
    await connection.rollback();
    console.error("Error Booking:", error);
    res.status(500).json({ message: error.message });
  } finally {
    connection.release();
  }
});

module.exports = router;
