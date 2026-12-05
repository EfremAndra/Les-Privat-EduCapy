














































































































































// get method untuk mata pelajaran yang diajar
router.get("/mata-pelajaran", async (req, res) => {
  try {
    // query untuk mendapatkan mapel yang diajar oleh seluruh guru
    const query = `
      SELECT
        MIN(mp.id_mapel) AS id,
        mp.nama,
        tp.jenjang,
        GROUP_CONCAT(DISTINCT u.nama SEPARATOR ', ') AS pengajar
      FROM mata_pelajaran mp
      JOIN tingkat_pendidikan tp ON mp.id_pendidikan = tp.id_pendidikan
      LEFT JOIN keahlian k ON k.id_mapel = mp.id_mapel
      LEFT JOIN guru g ON g.id_guru = k.id_guru
      LEFT JOIN user u ON u.id_user = g.id_guru
      GROUP BY mp.nama, tp.jenjang
    `;

    const [rows] = await db.query(query);

    return res.status(200).json({
      status: "success",
      data: rows,
    });
  } catch (error) {
    console.error("Gagal mengambil data mata pelajaran: ", error);
    res
      .status(500)
      .json({ error: "Gagal mengambil data mata pelajaran dari server" });
  }
});
// post method untuk menyimpan mata pelajaran baru yang ditambahkan admin
router.post("/mata-pelajaran", async (req, res) => {
  const { nama, jenjang, tingkat } = req.body;

  if (!nama || !jenjang || !tingkat) {
    return res.status(400).json({ message: "Lengkapi data yang diperlukan!" });
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Cari atau pastikan tingkat_pendidikan ada
    let [tpRows] = await connection.query(
      "SELECT id_pendidikan FROM tingkat_pendidikan WHERE jenjang = ? AND tingkat = ?",
      [jenjang, tingkat],
    );

    let idPendidiakan;
    if (tpRows.length === 0) {
      // Jika belum ada, buat baru
      const [insertTp] = await connection.query(
        "INSERT INTO tingkat_pendidikan (jenjang, tingkat) VALUES (?, ?)",
        [jenjang, tingkat],
      );
      idPendidiakan = insertTp.insertId;
    } else {
      idPendidiakan = tpRows[0].id_pendidikan;
    }

    // 2. Cek apakah mata pelajaran dengan nama dan id_pendidikan yang sama sudah ada
    const [existingMapel] = await connection.query(
      "SELECT * FROM mata_pelajaran WHERE nama = ? AND id_pendidikan = ?",
      [nama, idPendidiakan],
    );

    if (existingMapel.length > 0) {
      await connection.rollback();
      return res
        .status(409)
        .json({ message: "Mata Pelajaran untuk tingkat ini sudah ada!" });
    }

    // 3. Insert mata pelajaran
    const insertMapel =
      "INSERT INTO mata_pelajaran (id_pendidikan, nama) VALUES (?, ?)";
    const [mapelResult] = await connection.query(insertMapel, [
      idPendidiakan,
      nama,
    ]);
    const newMapelId = mapelResult.insertId;

    await connection.commit();

    res.status(201).json({
      message: "Mata Pelajaran berhasil didaftarkan",
      data: {
        id: newMapelId,
        nama,
        jenjang,
        tingkat,
      },
    });
  } catch (err) {
    await connection.rollback();
    console.error("Error creating mata pelajaran:", err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  } finally {
    connection.release();
  }
});
// get method untuk mendapatkan statistik dashboard admin
router.get("/dashboard", async (req, res) => {
  try {
    // query untuk mendapatkan total sesi mendatang
    const sqlSesiMendatang = `
    SELECT 
    COUNT(id_penditem) AS sesi_mendatang 
    FROM pendaftaran_item 
    WHERE status = 'Mendatang' AND tanggal_mulai >= CURDATE();
    `;

    // query untuk mendapatkan total mata pelajaran
    const sqlPelajaran = `
    SELECT 
    COUNT(id_mapel) AS total_pelajaran 
    FROM mata_pelajaran;
    `;

    // query untuk mendapatkan mata pelajaran yang banyak diikuti
    const sqlTopMapel = `
      SELECT 
          mp.nama AS mapel_terfavorit, 
          COUNT(pi.id_penditem) AS total_diambil
      FROM pendaftaran_item pi
      JOIN mata_pelajaran mp ON pi.id_mapel = mp.id_mapel
      GROUP BY pi.id_mapel
      ORDER BY total_diambil DESC
      LIMIT 1;
    `;
    // query untuk menghitung total jam mengajar guru di rentang tertentu
    const sqlSumJamGuru = `
      SELECT 
          COALESCE(SUM(TIMESTAMPDIFF(MINUTE, j.jam_mulai, j.jam_selesai)) / 60, 0) AS kapasitas_jam_per_minggu
      FROM jadwal j
      JOIN jadwal_kesediaan jk ON j.id_kesediaan = jk.id_kesediaan
      WHERE CURDATE() BETWEEN jk.tanggal_awal_bersedia AND jk.tanggal_akhir_bersedia;
    `;
    // query untuk mendapatkan seluruh pendaftaran terbaru
    const sqlRecentPendaftaran = `
      SELECT 
        pi.id_penditem, 
        u_murid.nama AS nama_murid, 
        u_guru.nama AS nama_guru, 
        mp.nama AS nama_mapel,
        pi.created_at
      FROM pendaftaran_item pi
      JOIN pendaftaran p ON pi.id_daftar = p.id_daftar
      JOIN user u_murid ON p.id_murid = u_murid.id_user
      JOIN jadwal j ON pi.id_jadwal = j.id_jadwal
      JOIN jadwal_kesediaan jk ON j.id_kesediaan = jk.id_kesediaan
      JOIN user u_guru ON jk.id_guru = u_guru.id_user
      JOIN mata_pelajaran mp ON pi.id_mapel = mp.id_mapel
      ORDER BY pi.id_penditem DESC 
      LIMIT 5
    `;
    // query untuk mendapatkan seluruh akun guru
    const sqlGuruDaftar = `
      SELECT 
        id_user, 
        nama, 
        email,
        created_at
      FROM user 
      WHERE role = 'guru' 
      ORDER BY id_user DESC 
      LIMIT 5
    `;
    // query untuk mendapatkan akun murid
    const sqlMuridDaftar = `
      SELECT 
        id_user, 
        nama, 
        email,
        created_at
      FROM user 
      WHERE role = 'murid' 
      ORDER BY id_user DESC 
      LIMIT 5
    `;

    const [
      [sesiMendatangResult],
      [pelajaranResult],
      [topMapelResult],
      [banyakJamResult],
      [pendaftaraanTerbaru],
      [guruBaruResult],
      [muridBaruResult],
    ] = await Promise.all([
      db.query(sqlSesiMendatang),
      db.query(sqlPelajaran),
      db.query(sqlTopMapel),
      db.query(sqlSumJamGuru),
      db.query(sqlRecentPendaftaran),
      db.query(sqlGuruDaftar),
      db.query(sqlMuridDaftar),
    ]);

    const dashboardData = {
      statistik: {
        sesi_mendatang: sesiMendatangResult[0].sesi_mendatang,
        total_pelajaran: pelajaranResult[0].total_pelajaran,
        mapel_terfavorit:
          topMapelResult.length > 0 ? topMapelResult[0].mapel_terfavorit : "-",
        jam_tersedia: parseFloat(banyakJamResult[0].kapasitas_jam_per_minggu),
      },
      log_aktivitas: {
        pendaftaran: pendaftaraanTerbaru,
        guru_baru: guruBaruResult,
        murid_baru: muridBaruResult,
      },
    };

    res.status(200).json({
      status: "success",
      data: dashboardData,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
});

// ==========================================
// WP 7.1.6: PENGELOLAAN PENDAFTARAN OLEH ADMIN
// ==========================================

// 1. GET: Mengambil seluruh daftar pendaftaran les murid
router.get("/pendaftaran", async (req, res) => {
  try {
    const query = `
      SELECT 
        pi.id_penditem,
        pi.id_daftar,
        pi.id_jadwal,
        pi.id_mapel,
        pi.tanggal_mulai,
        pi.tanggal_selesai,
        pi.jam_mulai_les,
        pi.jam_selesai_les,
        pi.status,
        pi.created_at,
        j.hari_mengajar,
        u_murid.id_user AS id_murid,
        u_murid.nama AS nama_murid,
        u_murid.email AS email_murid,
        u_guru.id_user AS id_guru,
        u_guru.nama AS nama_guru,
        mp.nama AS nama_mapel,
        tp.jenjang,
        tp.tingkat
      FROM pendaftaran_item pi
      JOIN pendaftaran p ON pi.id_daftar = p.id_daftar
      JOIN user u_murid ON p.id_murid = u_murid.id_user
      JOIN jadwal j ON pi.id_jadwal = j.id_jadwal
      JOIN jadwal_kesediaan jk ON j.id_kesediaan = jk.id_kesediaan
      JOIN user u_guru ON jk.id_guru = u_guru.id_user
      JOIN mata_pelajaran mp ON pi.id_mapel = mp.id_mapel
      LEFT JOIN tingkat_pendidikan tp ON mp.id_pendidikan = tp.id_pendidikan
      ORDER BY pi.id_penditem DESC
    `;

    const [rows] = await db.query(query);

    return res.status(200).json({
      status: "success",
      data: rows,
    });
  } catch (error) {
    console.error("Gagal mengambil data pendaftaran:", error);
    return res
      .status(500)
      .json({ message: "Gagal mengambil data pendaftaran dari server" });
  }
});

// 2. PUT: Mengubah status pendaftaran ('Mendatang', 'Selesai', 'Batal')
router.put("/pendaftaran/:id/status", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const allowedStatus = ["Mendatang", "Selesai", "Batal"];
  if (!allowedStatus.includes(status)) {
    return res.status(400).json({ message: "Status pendaftaran tidak valid!" });
  }

  try {
    const [result] = await db.query(
      "UPDATE pendaftaran_item SET status = ? WHERE id_penditem = ?",
      [status, id]
    );

    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ message: "Data pendaftaran tidak ditemukan" });
    }

    return res.status(200).json({
      status: "success",
      message: "Status pendaftaran berhasil diperbarui",
    });
  } catch (error) {
    console.error("Gagal memperbarui status pendaftaran:", error);
    return res
      .status(500)
      .json({ message: "Terjadi kesalahan saat memperbarui status" });
  }
});

// 3. DELETE: Menghapus data pendaftaran
router.delete("/pendaftaran/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await db.query(
      "DELETE FROM pendaftaran_item WHERE id_penditem = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ message: "Data pendaftaran tidak ditemukan" });
    }

    return res.status(200).json({
      status: "success",
      message: "Data pendaftaran berhasil dihapus",
    });
  } catch (error) {
    console.error("Gagal menghapus data pendaftaran:", error);
    return res
      .status(500)
      .json({ message: "Terjadi kesalahan saat menghapus data pendaftaran" });
  }
});

module.exports = router;