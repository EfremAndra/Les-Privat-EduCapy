const express = require("express");
const db = require("../config/db");
const { verifyToken } = require("../middlewares/authMiddleware");
const router = express.Router();
// Dipasang di /api/murid

// get method untuk mengambil jadwal murid
router.get("/jadwalku", verifyToken, async (req, res) => {
  const idMurid = req.user.id_user;
  // query untuk mengambil nama guru, nama mapel, hari mengajar, tanggal kontrak les, jam mulai dan selesai les, status, jenjang dari pendaftaran item
  const query = `SELECT u.nama as nama_guru, 
                    mp.nama as nama_mapel, 
                    j.hari_mengajar, 
                    pi.tanggal_mulai,
                    pi.tanggal_selesai,
                    pi.jam_mulai_les, 
                    pi.jam_selesai_les, 
                    pi.status,
                    tp.jenjang,
                    tp.tingkat
                FROM pendaftaran_item pi
                JOIN jadwal j ON j.id_jadwal=pi.id_jadwal 
                JOIN mata_pelajaran mp ON mp.id_mapel=pi.id_mapel
                JOIN tingkat_pendidikan tp ON tp.id_pendidikan = mp.id_pendidikan
                JOIN pendaftaran p ON p.id_daftar=pi.id_daftar
                JOIN jadwal_kesediaan jd ON jd.id_kesediaan=j.id_kesediaan
                JOIN guru g ON g.id_guru = jd.id_guru
                JOIN user u ON u.id_user = g.id_guru
                WHERE p.id_murid= ?`;
  // query untuk update status kelas jadi selesai jika tanggal mulai sudah lebih besar dari tanggal sekarang dan jam mengajar lebih kecil dari jam sekarang
  const updateQuery = `UPDATE pendaftaran_item pi
                       JOIN jadwal j ON j.id_jadwal=pi.id_jadwal
                       SET pi.status='Selesai'
                       WHERE pi.status='Mendatang'
                        AND pi.id_daftar IN (SELECT id_daftar FROM pendaftaran WHERE id_murid= ?)
                        AND (
                            CURDATE()>pi.tanggal_mulai OR DAYNAME(CURDATE())=hari_mengajar AND CURTIME()>pi.jam_selesai_les)`;
  try {
    await db.query(updateQuery, [idMurid]);
    const [results] = await db.query(query, [idMurid]);
    res.status(200).json(results);
  } catch (err) {
    console.error("gagal mengambil jadwal murid", err);
    return res.status(500).json({ error: "gagal mengambil data jadwal murid" });
  }
});

module.exports = router;
