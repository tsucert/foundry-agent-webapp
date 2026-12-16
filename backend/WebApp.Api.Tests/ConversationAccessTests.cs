using Microsoft.VisualStudio.TestTools.UnitTesting;
using WebApp.Api.Services;

namespace WebApp.Api.Tests;

[TestClass]
public class ConversationAccessTests
{
    [TestMethod]
    public void RestrictsToSignedInUser_OnlyInManagedIdentityMode()
    {
        Assert.IsTrue(ConversationAccess.RestrictsToSignedInUser(useOnBehalfOf: false, "user-1"));
        Assert.IsFalse(ConversationAccess.RestrictsToSignedInUser(useOnBehalfOf: true, "user-1"));
        Assert.IsFalse(ConversationAccess.RestrictsToSignedInUser(useOnBehalfOf: false, null));
    }

    [TestMethod]
    public void IsVisibleToUser_RequiresMatchingOwnerTag()
    {
        var own = new Dictionary<string, string> { ["userId"] = "user-1", ["title"] = "Hello" };
        var other = new Dictionary<string, string> { ["userId"] = "user-2" };

        Assert.IsTrue(ConversationAccess.IsVisibleToUser(own, "user-1"));
        Assert.IsFalse(ConversationAccess.IsVisibleToUser(other, "user-1"));
        Assert.IsFalse(ConversationAccess.IsVisibleToUser(new Dictionary<string, string> { ["title"] = "Old" }, "user-1"));
        Assert.IsFalse(ConversationAccess.IsVisibleToUser(null, "user-1"));
    }

    [TestMethod]
    public void CanOpen_AllowsUntaggedAndRejectsAnotherUserWhenRestricted()
    {
        var other = new Dictionary<string, string> { ["userId"] = "user-2" };
        var untagged = new Dictionary<string, string> { ["title"] = "From Flow" };

        Assert.IsFalse(ConversationAccess.CanOpen(other, "user-1", useOnBehalfOf: false));
        Assert.IsTrue(ConversationAccess.CanOpen(untagged, "user-1", useOnBehalfOf: false));
        Assert.IsTrue(ConversationAccess.CanOpen(other, "user-1", useOnBehalfOf: true));
    }
}
