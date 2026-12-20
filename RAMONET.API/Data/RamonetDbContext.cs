using Microsoft.EntityFrameworkCore;
using RAMONET.API.Entities;

namespace RAMONET.API.Data;

// The bridge between C# classes and the SQL Server database.
// Each DbSet below becomes one table.
public class RamonetDbContext : DbContext
{
    public RamonetDbContext(DbContextOptions<RamonetDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<RoomMember> RoomMembers => Set<RoomMember>();
    public DbSet<SharedPage> Pages => Set<SharedPage>();
    public DbSet<SessionEvent> SessionEvents => Set<SessionEvent>();
    public DbSet<TaskItem> TaskItems => Set<TaskItem>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>(e =>
        {
            e.Property(x => x.DisplayName).HasMaxLength(60);
            e.Property(x => x.Email).HasMaxLength(200);
            e.HasIndex(x => x.Email).IsUnique();
        });

        b.Entity<Room>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(100);
            e.Property(x => x.JoinCode).HasMaxLength(6);
            e.HasIndex(x => x.JoinCode).IsUnique();
            e.HasOne(x => x.Owner).WithMany().HasForeignKey(x => x.OwnerId);
        });

        b.Entity<RoomMember>(e =>
        {
            e.HasKey(x => new { x.RoomId, x.UserId });
            e.Property(x => x.Role).HasMaxLength(20);
        });

        b.Entity<SharedPage>(e =>
        {
            e.Property(x => x.Url).HasMaxLength(500);
            e.Property(x => x.Title).HasMaxLength(300);
            e.HasIndex(x => new { x.RoomId, x.Url }).IsUnique();
        });

        b.Entity<SessionEvent>(e =>
        {
            e.Property(x => x.Type).HasMaxLength(30);
            e.Property(x => x.Text).HasMaxLength(2000);
            e.HasIndex(x => new { x.RoomId, x.Id });
        });

        b.Entity<TaskItem>(e =>
        {
            e.Property(x => x.Title).HasMaxLength(200);
        });

        // SQL Server rejects tables with several cascading delete paths.
        // Simplest safe rule: never cascade. Deleting a parent that still has children fails.
        foreach (var fk in b.Model.GetEntityTypes().SelectMany(t => t.GetForeignKeys()))
        {
            fk.DeleteBehavior = DeleteBehavior.Restrict;
        }
    }
}
